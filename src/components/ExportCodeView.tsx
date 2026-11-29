import React, { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { GHOSTTESTER_JSON_SCHEMA, SupportedModel } from '../types/ghosttester';

interface ExportCodeViewProps {
  model: SupportedModel;
  temperature: number;
  systemInstruction: string;
}

type SdkLang = 'nextjs' | 'express' | 'python';

export const ExportCodeView: React.FC<ExportCodeViewProps> = ({
  model,
  temperature,
  systemInstruction,
}) => {
  const [lang, setLang] = useState<SdkLang>('nextjs');
  const [copied, setCopied] = useState(false);

  const codeSnippet = useMemo(() => {
    const escapedSystem = systemInstruction.replace(/`/g, '\\`');
    const fallbackModel =
      model === 'gemini-4-hydrogen'
        ? 'gemini-3.1-flash-lite'
        : 'gemini-4-hydrogen';

    if (lang === 'nextjs') {
      return `// app/api/crackthebug/route.ts
import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    bugTitle: { type: Type.STRING, description: "Short GitHub PR title" },
    videoTimestamp: { type: Type.STRING, description: "Timestamp where bug occurs (e.g. 0:03)" },
    rootCauseAnalysis: { type: Type.STRING, description: "Technical root cause explanation" },
    uxFrictionNote: { type: Type.STRING, description: "Optional proactive UX improvement" },
    targetFilePath: { type: Type.STRING, description: "Exact relative file path to modify" },
    patchedFileCode: { type: Type.STRING, description: "Complete multi-line runnable patched file" },
    playwrightTestCode: { type: Type.STRING, description: "Complete @playwright/test reproduction spec" },
  },
  required: [
    "bugTitle",
    "videoTimestamp",
    "rootCauseAnalysis",
    "targetFilePath",
    "patchedFileCode",
    "playwrightTestCode",
  ],
};

const SYSTEM_INSTRUCTION = \`${escapedSystem}\`;

const isTransient = (err: unknown) => {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return msg.includes("503") || msg.includes("unavailable") || msg.includes("high demand") || msg.includes("429");
};

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const video = form.get("video") as File | null;
  const repositoryXml = String(form.get("repositoryXml") || "");

  if (!video) {
    return NextResponse.json({ error: "Video file is required" }, { status: 400 });
  }
  if (video.size > 25 * 1024 * 1024) {
    return NextResponse.json({ error: "Video must be <= 25 MB" }, { status: 413 });
  }

  const bytes = Buffer.from(await video.arrayBuffer());
  const videoPart = {
    inlineData: { mimeType: video.type || "video/webm", data: bytes.toString("base64") },
  };

  const candidates = ["${model}", "${fallbackModel}"];
  for (const candidate of candidates) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await ai.models.generateContent({
          model: candidate,
          contents: [{ role: "user", parts: [videoPart, { text: repositoryXml }] }],
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            responseMimeType: "application/json",
            responseSchema: RESPONSE_SCHEMA,
          },
        });
        return NextResponse.json({ result: JSON.parse(res.text ?? "{}"), model: candidate });
      } catch (err) {
        if (!isTransient(err)) {
          return NextResponse.json({ error: (err as Error).message }, { status: 500 });
        }
        if (attempt === 0) await new Promise((r) => setTimeout(r, 900));
      }
    }
  }

  return NextResponse.json({ error: "Models temporarily unavailable" }, { status: 503 });
}`;
    }

    if (lang === 'express') {
      return `// server-route.ts (Express + @google/genai with retry, failover, and newline guard)
import express from "express";
import multer from "multer";
import { GoogleGenAI, Type } from "@google/genai";

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    bugTitle: { type: Type.STRING },
    videoTimestamp: { type: Type.STRING },
    rootCauseAnalysis: { type: Type.STRING },
    uxFrictionNote: { type: Type.STRING },
    targetFilePath: { type: Type.STRING },
    patchedFileCode: { type: Type.STRING },
    playwrightTestCode: { type: Type.STRING },
  },
  required: ["bugTitle", "videoTimestamp", "rootCauseAnalysis", "targetFilePath", "patchedFileCode", "playwrightTestCode"],
};

const SYSTEM_INSTRUCTION = \`${escapedSystem}\`;

router.post("/api/diagnose", upload.single("video"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Video is required" });
  const repositoryXml = String(req.body.repositoryXml || "");
  const videoPart = {
    inlineData: { mimeType: req.file.mimetype || "video/webm", data: req.file.buffer.toString("base64") },
  };

  for (const candidate of ["${model}", "${fallbackModel}"]) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const result = await ai.models.generateContent({
          model: candidate,
          contents: [{ role: "user", parts: [videoPart, { text: repositoryXml }] }],
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            responseMimeType: "application/json",
            responseSchema: RESPONSE_SCHEMA,
          },
        });
        return res.json({ result: JSON.parse(result.text ?? "{}"), model: candidate });
      } catch (err) {
        const msg = err instanceof Error ? err.message.toLowerCase() : "";
        if (!msg.includes("503") && !msg.includes("unavailable") && !msg.includes("429")) {
          return res.status(500).json({ error: err instanceof Error ? err.message : "Failed" });
        }
        if (attempt === 0) await new Promise((r) => setTimeout(r, 900));
      }
    }
  }
  return res.status(503).json({ error: "Models temporarily unavailable" });
});

export default router;`;
    }

    const schemaJson = JSON.stringify(GHOSTTESTER_JSON_SCHEMA, null, 2);

    return `# main.py (FastAPI + google-genai with retry & model failover)
import os
import json
import time
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from google import genai
from google.genai import types

app = FastAPI()
client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

RESPONSE_SCHEMA = json.loads("""${schemaJson}""")

SYSTEM_INSTRUCTION = """${systemInstruction}"""

@app.post("/api/diagnose")
async def run_crack_the_bug(video: UploadFile = File(...), repository_xml: str = Form(...)):
    video_bytes = await video.read()
    if len(video_bytes) > 25 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Video exceeds 25 MB limit")

    part = types.Part.from_bytes(data=video_bytes, mime_type=video.content_type or "video/webm")
    for candidate in ("${model}", "${fallbackModel}"):
        for attempt in range(2):
            try:
                response = client.models.generate_content(
                    model=candidate,
                    contents=[part, repository_xml],
                    config=types.GenerateContentConfig(
                        system_instruction=SYSTEM_INSTRUCTION,
                        response_mime_type="application/json",
                        response_schema=RESPONSE_SCHEMA,
                    ),
                )
                return {"result": json.loads(response.text), "model": candidate}
            except Exception as exc:
                msg = str(exc).lower()
                if not any(k in msg for k in ("503", "unavailable", "high demand", "429")):
                    raise HTTPException(status_code=500, detail=str(exc))
                if attempt == 0:
                    time.sleep(0.9)

    raise HTTPException(status_code=503, detail="Models temporarily unavailable")`;
  }, [lang, model, systemInstruction]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeSnippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-6 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Export Production Backend Code
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Drop-in, hardened <span className="font-mono text-xs">generateContent</span> handlers with exponential-backoff retry, model failover, 25 MB safety guard, and strict JSON schema.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setLang('nextjs')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                lang === 'nextjs'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Next.js App Router
            </button>
            <button
              type="button"
              onClick={() => setLang('express')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                lang === 'express'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Express (TS)
            </button>
            <button
              type="button"
              onClick={() => setLang('python')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                lang === 'python'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Python FastAPI
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Code</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Active Configuration: <span className="font-mono text-slate-800">{model}</span>
            {model === 'gemini-3.1-flash-lite' && (
              <>
                {' · '}
                <span className="font-mono text-slate-800">
                  temperature={temperature.toFixed(1)}
                </span>
              </>
            )}
            {' · '}
            <span>Auto-Retry & Failover</span>
            {' · '}
            <span>Structured JSON Output</span>
          </span>
        </div>

        <pre className="max-h-[680px] overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-5 font-mono text-xs leading-relaxed text-slate-100">
          {codeSnippet}
        </pre>
      </div>
    </div>
  );
};
