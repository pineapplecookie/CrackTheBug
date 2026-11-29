import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { GoogleGenAI, Type } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const MAX_VIDEO_BYTES = 25 * 1024 * 1024; // 25 MB (stays within Cloud Run 32 MB HTTP request ceiling)
const INLINE_THRESHOLD_BYTES = 14 * 1024 * 1024; // 14 MB inline base64 threshold

const ALLOWED_MODELS = new Set(['gemini-4-hydrogen', 'gemini-3.1-flash-lite']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_VIDEO_BYTES,
  },
});

const ghostTesterResponseSchema = {
  type: Type.OBJECT,
  properties: {
    bugTitle: {
      type: Type.STRING,
      description: 'Short, clear GitHub Pull Request title describing the bug fix',
    },
    videoTimestamp: {
      type: Type.STRING,
      description: 'Exact timestamp in the video where the bug occurs (e.g., 0:04)',
    },
    rootCauseAnalysis: {
      type: Type.STRING,
      description: 'Clear technical explanation of what broke in the video and why it happened in the code',
    },
    uxFrictionNote: {
      type: Type.STRING,
      description: 'Optional proactive UX improvement spotted from user cursor behavior or layout',
    },
    targetFilePath: {
      type: Type.STRING,
      description: 'Exact relative file path in the repository that needs to be modified (e.g., src/components/CheckoutButton.tsx)',
    },
    patchedFileCode: {
      type: Type.STRING,
      description: 'The complete, valid, ready-to-commit code for targetFilePath with the bug fixed',
    },
    playwrightTestCode: {
      type: Type.STRING,
      description: 'Complete Playwright test file (repro.spec.ts) that reproduces the exact steps and viewport from the video',
    },
  },
  required: [
    'bugTitle',
    'videoTimestamp',
    'rootCauseAnalysis',
    'targetFilePath',
    'patchedFileCode',
    'playwrightTestCode',
  ],
};

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildRepositoryXmlPrompt(
  files: Array<{ path: string; content: string }>,
  userInstruction: string
): string {
  const fileBlocks = files
    .map(
      (f) => `<file path="${f.path.replace(/"/g, '&quot;')}">\n${f.content}\n</file>`
    )
    .join('\n');

  return `<repository_files>\n${fileBlocks}\n</repository_files>\n\n${userInstruction}`;
}

async function waitForFileActive(
  ai: GoogleGenAI,
  fileName: string,
  timeoutMs = 60000
) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const fileInfo = await ai.files.get({ name: fileName });
    if (fileInfo.state === 'ACTIVE') {
      return fileInfo;
    }
    if (fileInfo.state === 'FAILED') {
      throw new Error('Gemini video processing failed on uploaded file.');
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  throw new Error('Timed out waiting for uploaded video to finish processing.');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      hasApiKey: Boolean(
        process.env.GEMINI_API_KEY &&
          process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      ),
    });
  });

  app.post(
    '/api/diagnose',
    upload.single('video'),
    async (req: Request, res: Response) => {
      const startTime = Date.now();
      let tempFilePath: string | null = null;
      let uploadedGeminiFileName: string | null = null;
      let ai: GoogleGenAI | null = null;

      try {
        ai = getGeminiClient();

        const videoFile = req.file;
        if (!videoFile) {
          res.status(400).json({
            error: 'A screen recording video (.mp4, .webm, or .mov) is required.',
          });
          return;
        }

        const mimeType = videoFile.mimetype || 'video/webm';
        if (!mimeType.startsWith('video/')) {
          res.status(400).json({
            error: `Unsupported file type "${mimeType}". Upload an .mp4, .webm, or .mov screen recording.`,
          });
          return;
        }

        const rawFilesJson = String(req.body.filesJson || '[]');
        let files: Array<{ path: string; content: string }> = [];
        try {
          const parsed = JSON.parse(rawFilesJson);
          if (!Array.isArray(parsed) || parsed.length === 0) {
            throw new Error('At least one repository file is required.');
          }
          files = parsed
            .filter(
              (item) =>
                item &&
                typeof item.path === 'string' &&
                item.path.trim().length > 0 &&
                typeof item.content === 'string'
            )
            .map((item) => ({
              path: item.path.trim(),
              content: item.content,
            }));
          if (files.length === 0) {
            throw new Error('At least one non-empty repository file path is required.');
          }
        } catch (parseErr) {
          res.status(400).json({
            error:
              parseErr instanceof Error
                ? parseErr.message
                : 'Invalid repository files payload.',
          });
          return;
        }

        const requestedModel = String(req.body.model || 'gemini-4-hydrogen');
        const model = ALLOWED_MODELS.has(requestedModel)
          ? requestedModel
          : 'gemini-4-hydrogen';

        const systemInstruction = String(req.body.systemInstruction || '').trim();
        const userInstruction = String(
          req.body.userInstruction ||
            'Based on the attached screen recording and repository files above, diagnose the visual or functional bug shown in the video, generate a Playwright reproduction test, and provide the complete patched file to fix the issue.'
        ).trim();

        const xmlPrompt = buildRepositoryXmlPrompt(files, userInstruction);

        let videoPart:
          | { inlineData: { mimeType: string; data: string } }
          | { fileData: { fileUri: string; mimeType: string } };
        let usedFilesApi = false;

        if (videoFile.buffer.length <= INLINE_THRESHOLD_BYTES) {
          videoPart = {
            inlineData: {
              mimeType,
              data: videoFile.buffer.toString('base64'),
            },
          };
        } else {
          usedFilesApi = true;
          const ext = mimeType.includes('mp4') ? '.mp4' : '.webm';
          tempFilePath = path.join(
            os.tmpdir(),
            `crackthebug-${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`
          );
          await fs.writeFile(tempFilePath, videoFile.buffer);

          const uploaded = await ai.files.upload({
            file: tempFilePath,
            config: {
              mimeType,
              displayName: videoFile.originalname || `recording${ext}`,
            },
          });
          uploadedGeminiFileName = uploaded.name || null;
          const activeFile = uploaded.name
            ? await waitForFileActive(ai, uploaded.name)
            : uploaded;

          if (!activeFile.uri) {
            throw new Error('Gemini File API did not return a valid file URI.');
          }

          videoPart = {
            fileData: {
              fileUri: activeFile.uri,
              mimeType: activeFile.mimeType || mimeType,
            },
          };
        }

        const config: Record<string, unknown> = {
          responseMimeType: 'application/json',
          responseSchema: ghostTesterResponseSchema,
        };

        if (systemInstruction) {
          config.systemInstruction = systemInstruction;
        }

        const isTransientError = (err: unknown): boolean => {
          const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
          return (
            msg.includes('503') ||
            msg.includes('unavailable') ||
            msg.includes('high demand') ||
            msg.includes('overloaded') ||
            msg.includes('temporarily') ||
            msg.includes('429') ||
            msg.includes('resource_exhausted')
          );
        };

        const candidateModels =
          model === 'gemini-4-hydrogen'
            ? ['gemini-4-hydrogen', 'gemini-3.1-flash-lite']
            : ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'];

        let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
        let usedModel = model;
        let lastError: unknown = null;

        for (const candidate of candidateModels) {
          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              response = await ai.models.generateContent({
                model: candidate,
                contents: [
                  {
                    role: 'user',
                    parts: [videoPart, { text: xmlPrompt }],
                  },
                ],
                config,
              });
              usedModel = candidate;
              lastError = null;
              break;
            } catch (err) {
              lastError = err;
              if (!isTransientError(err)) {
                throw err;
              }
              if (attempt === 0) {
                await new Promise((resolve) => setTimeout(resolve, 900));
              }
            }
          }
          if (response) {
            break;
          }
        }

        if (!response) {
          throw lastError ?? new Error('All Gemini models are currently unavailable.');
        }

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          throw new Error('Gemini returned an empty response.');
        }

        let diagnosis: Record<string, unknown>;
        try {
          diagnosis = JSON.parse(rawText);
        } catch {
          throw new Error('Gemini returned malformed JSON output.');
        }

        // Normalize literal double-escaped newlines if present
        const normalizeNewlines = (val: unknown): string => {
          if (typeof val !== 'string') return '';
          if (!val.includes('\n') && val.includes('\\n')) {
            return val.replace(/\\n/g, '\n').replace(/\\t/g, '  ');
          }
          return val;
        };

        if (typeof diagnosis.patchedFileCode === 'string') {
          diagnosis.patchedFileCode = normalizeNewlines(diagnosis.patchedFileCode);
        }
        if (typeof diagnosis.playwrightTestCode === 'string') {
          diagnosis.playwrightTestCode = normalizeNewlines(diagnosis.playwrightTestCode);
        }

        // If the model collapsed a multi-line file onto 1-2 lines, request clean multi-line output
        const targetPath =
          typeof diagnosis.targetFilePath === 'string'
            ? diagnosis.targetFilePath.trim()
            : '';
        const originalFile =
          files.find((f) => f.path === targetPath) ??
          files.find((f) => f.path.endsWith(targetPath));
        const originalLineCount = originalFile
          ? originalFile.content.split('\n').length
          : 0;
        const patchedLineCount =
          typeof diagnosis.patchedFileCode === 'string'
            ? diagnosis.patchedFileCode.split('\n').length
            : 0;

        if (originalLineCount > 5 && patchedLineCount <= 2) {
          try {
            const repairPrompt = `Rewrite the patched code below as a clean, multi-line, properly indented file preserving all lines and formatting from the original ${targetPath}. Return ONLY the complete file text with real newlines.\n\nOriginal file:\n${originalFile?.content ?? ''}\n\nCollapsed patch:\n${String(diagnosis.patchedFileCode ?? '')}`;
            const repairResp = await ai.models.generateContent({
              model: usedModel,
              contents: repairPrompt,
            });
            const cleaned = (repairResp.text ?? '')
              .trim()
              .replace(/^```[a-zA-Z]*\n/, '')
              .replace(/\n```$/, '')
              .trim();
            if (cleaned.split('\n').length > 3) {
              diagnosis.patchedFileCode = cleaned;
            }
          } catch {
            // Keep original diagnosis output if repair call fails
          }
        }

        res.json({
          result: diagnosis,
          meta: {
            model: usedModel,
            latencyMs: Date.now() - startTime,
            fileCount: files.length,
            videoSizeBytes: videoFile.buffer.length,
            usedFilesApi,
          },
        });
      } catch (err) {
        let message =
          err instanceof Error ? err.message : 'Unexpected server error during diagnosis.';
        try {
          const parsedErr = JSON.parse(message);
          if (parsedErr?.error?.message) {
            message = parsedErr.error.message;
          }
        } catch {
          // Keep original error string
        }
        const statusCode =
          message.includes('GEMINI_API_KEY') || message.includes('PERMISSION_DENIED')
            ? 403
            : message.includes('RESOURCE_EXHAUSTED') || message.includes('429')
              ? 429
              : 500;
        res.status(statusCode).json({ error: message });
      } finally {
        if (tempFilePath) {
          fs.unlink(tempFilePath).catch(() => {});
        }
        if (ai && uploadedGeminiFileName) {
          ai.files.delete({ name: uploadedGeminiFileName }).catch(() => {});
        }
      }
    }
  );

  // Never let unmatched /api routes fall through to SPA HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Always return JSON from Express error middleware
  app.use(
    (
      err: unknown,
      _req: Request,
      res: Response,
      _next: express.NextFunction
    ) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({
            error: 'Video exceeds the 25 MB upload limit. Trim to a 10–30 second clip.',
          });
          return;
        }
        res.status(400).json({ error: err.message });
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Unexpected server error.';
      res.status(500).json({ error: message });
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CrackTheBug server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CrackTheBug server:', err);
  process.exit(1);
});
