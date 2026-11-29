import { useCallback, useState } from 'react';
import { AppView, TopBar } from './components/TopBar';
import { VideoInputPanel } from './components/VideoInputPanel';
import { RepositoryEditor } from './components/RepositoryEditor';
import { DiagnosisPanel } from './components/DiagnosisPanel';
import { LiveBugLab } from './components/LiveBugLab';
import { SchemaConfigView } from './components/SchemaConfigView';
import { ExportCodeView } from './components/ExportCodeView';
import {
  DEFAULT_SYSTEM_INSTRUCTION,
  DEFAULT_USER_PROMPT_INSTRUCTION,
  DEMO_PRESETS,
  DiagnosisResponseMeta,
  GhostTesterDiagnosis,
  RepoFile,
  SupportedModel,
} from './types/ghosttester';

function buildPresetFiles(presetId: string): RepoFile[] {
  const preset =
    DEMO_PRESETS.find((p) => p.id === presetId) ?? DEMO_PRESETS[0];
  return preset.files.map((f, index) => ({
    id: `${preset.id}-${index}-${Date.now()}`,
    path: f.path,
    content: f.content,
  }));
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('workbench');
  const [activePresetId, setActivePresetId] = useState<string>(
    DEMO_PRESETS[0].id
  );
  const [repoFiles, setRepoFiles] = useState<RepoFile[]>(() =>
    buildPresetFiles(DEMO_PRESETS[0].id)
  );
  const [activeFileId, setActiveFileId] = useState<string>(
    () => repoFiles[0]?.id ?? ''
  );

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [seekSeconds, setSeekSeconds] = useState<number | null>(null);

  const [model, setModel] = useState<SupportedModel>('gemini-4-hydrogen');
  const [temperature, setTemperature] = useState<number>(0.2);
  const [systemInstruction, setSystemInstruction] = useState<string>(
    DEFAULT_SYSTEM_INSTRUCTION
  );
  const [userInstruction, setUserInstruction] = useState<string>(
    DEFAULT_USER_PROMPT_INSTRUCTION
  );

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [diagnosisError, setDiagnosisError] = useState<string | null>(null);
  const [diagnosis, setDiagnosis] = useState<GhostTesterDiagnosis | null>(null);
  const [diagnosisMeta, setDiagnosisMeta] =
    useState<DiagnosisResponseMeta | null>(null);

  const handleLoadPreset = (presetId: string) => {
    const files = buildPresetFiles(presetId);
    setActivePresetId(presetId);
    setRepoFiles(files);
    setActiveFileId(files[0]?.id ?? '');
    setDiagnosis(null);
    setDiagnosisError(null);
  };

  const handleUpdateFileContent = (id: string, content: string) => {
    setRepoFiles((prev) =>
      prev.map((file) => (file.id === id ? { ...file, content } : file))
    );
  };

  const handleUpdateFilePath = (id: string, path: string) => {
    setRepoFiles((prev) =>
      prev.map((file) => (file.id === id ? { ...file, path } : file))
    );
  };

  const handleAddFile = (path: string) => {
    const newId = `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newFile: RepoFile = {
      id: newId,
      path,
      content: `// ${path}\n`,
    };
    setRepoFiles((prev) => [...prev, newFile]);
    setActiveFileId(newId);
  };

  const handleRemoveFile = (id: string) => {
    setRepoFiles((prev) => {
      const filtered = prev.filter((f) => f.id !== id);
      if (activeFileId === id && filtered.length > 0) {
        setActiveFileId(filtered[0].id);
      }
      return filtered;
    });
  };

  const handleApplyPatchToEditor = (
    targetPath: string,
    patchedCode: string
  ) => {
    const normalized = targetPath.trim();
    const match =
      repoFiles.find((f) => f.path.trim() === normalized) ??
      repoFiles.find((f) => f.path.endsWith(normalized));

    if (match) {
      handleUpdateFileContent(match.id, patchedCode);
      setActiveFileId(match.id);
    } else {
      const newId = `patched-${Date.now()}`;
      setRepoFiles((prev) => [
        ...prev,
        { id: newId, path: normalized, content: patchedCode },
      ]);
      setActiveFileId(newId);
    }
  };

  const handleRunDiagnosis = async () => {
    if (activeView !== 'workbench') {
      setActiveView('workbench');
    }

    if (!videoFile) {
      setDiagnosisError(
        'Upload a screen recording or click "Record 5s Demo Bug" before running diagnosis.'
      );
      return;
    }

    setIsAnalyzing(true);
    setDiagnosisError(null);

    try {
      // Pre-flight health warm-up wakes sleeping Cloud Run preview containers before multipart upload
      for (let warmAttempt = 0; warmAttempt < 3; warmAttempt++) {
        try {
          const healthRes = await fetch('/api/health', {
            cache: 'no-store',
            credentials: 'same-origin',
            headers: { Accept: 'application/json' },
          });
          const healthText = await healthRes.text();
          if (healthRes.ok && healthText.trimStart().startsWith('{')) {
            break;
          }
        } catch {
          // Ignore warm-up network jitter and retry briefly
        }
        await new Promise((resolve) => setTimeout(resolve, 900));
      }

      const buildFormData = () => {
        const fd = new FormData();
        fd.append('video', videoFile);
        fd.append(
          'filesJson',
          JSON.stringify(
            repoFiles.map((f) => ({ path: f.path, content: f.content }))
          )
        );
        fd.append('model', model);
        fd.append('temperature', String(temperature));
        fd.append('systemInstruction', systemInstruction);
        fd.append('userInstruction', userInstruction);
        return fd;
      };

      let payload: Record<string, unknown> = {};
      for (let attempt = 0; attempt < 2; attempt++) {
        const response = await fetch('/api/diagnose', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { Accept: 'application/json' },
          body: buildFormData(),
        });

        const rawText = await response.text();
        if (rawText.trimStart().startsWith('<')) {
          if (attempt === 0) {
            await new Promise((resolve) => setTimeout(resolve, 1400));
            continue;
          }
          throw new Error(
            `Preview gateway returned an HTML page (HTTP ${response.status}) instead of JSON. Reload the preview tab once and run again.`
          );
        }

        try {
          payload = rawText ? JSON.parse(rawText) : {};
        } catch {
          throw new Error(
            `Unexpected response format (HTTP ${response.status}): ${rawText.slice(0, 140)}`
          );
        }

        if (!response.ok) {
          throw new Error(
            (typeof payload.error === 'string' && payload.error) ||
              `Request failed (${response.status})`
          );
        }
        break;
      }

      setDiagnosis(payload.result as GhostTesterDiagnosis);
      setDiagnosisMeta(payload.meta as DiagnosisResponseMeta);
    } catch (err) {
      setDiagnosisError(
        err instanceof Error
          ? err.message
          : 'Failed to analyze recording with Gemini.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSendFromLab = (presetId: string, capturedVideo: File) => {
    const files = buildPresetFiles(presetId);
    setActivePresetId(presetId);
    setRepoFiles(files);
    setActiveFileId(files[0]?.id ?? '');
    setVideoFile(capturedVideo);
    setDiagnosis(null);
    setDiagnosisError(null);
    setActiveView('workbench');
  };

  const handleSeekHandled = useCallback(() => {
    setSeekSeconds(null);
  }, []);

  const canRun = Boolean(videoFile && repoFiles.length > 0);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onRunDiagnosis={handleRunDiagnosis}
        canRun={canRun}
        isAnalyzing={isAnalyzing}
      />

      <main>
        {activeView === 'workbench' && (
          <div className="mx-auto max-w-[1440px] px-6 py-6">
            {/* Compact Workbench Context Strip */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h1 className="font-display text-xl font-semibold tracking-tight text-slate-900">
                  Video-to-Patch QA Workbench
                </h1>
                <p className="mt-0.5 text-xs text-slate-500">
                  Correlate screen recordings with repository files to produce deterministic patches and Playwright tests
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span>
                  Model:{' '}
                  <button
                    type="button"
                    onClick={() => setActiveView('config')}
                    className="font-mono font-medium text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-blue-600 cursor-pointer"
                  >
                    {model}
                  </button>
                </span>
                {model === 'gemini-4-hydrogen' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Flash-tier multimodal</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>Structured JSON</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
              {/* Left Column: Multimodal Video + Repository Files */}
              <div className="lg:col-span-5 space-y-6">
                <VideoInputPanel
                  videoFile={videoFile}
                  onVideoChange={(file) => {
                    setVideoFile(file);
                    setDiagnosisError(null);
                  }}
                  seekSeconds={seekSeconds}
                  onSeekHandled={handleSeekHandled}
                  activePresetId={activePresetId}
                  onOpenLab={() => setActiveView('lab')}
                />

                <RepositoryEditor
                  files={repoFiles}
                  activeFileId={activeFileId}
                  activePresetId={activePresetId}
                  onSelectFile={setActiveFileId}
                  onUpdateFileContent={handleUpdateFileContent}
                  onUpdateFilePath={handleUpdateFilePath}
                  onAddFile={handleAddFile}
                  onRemoveFile={handleRemoveFile}
                  onLoadPreset={handleLoadPreset}
                  userInstruction={userInstruction}
                />
              </div>

              {/* Right Column: Structured Diagnosis, Patch Diff & Playwright Spec */}
              <div className="lg:col-span-7">
                <DiagnosisPanel
                  diagnosis={diagnosis}
                  meta={diagnosisMeta}
                  isAnalyzing={isAnalyzing}
                  error={diagnosisError}
                  repoFiles={repoFiles}
                  onJumpToTimestamp={(sec) => setSeekSeconds(sec)}
                  onApplyPatchToEditor={handleApplyPatchToEditor}
                />
              </div>
            </div>
          </div>
        )}

        {activeView === 'lab' && (
          <LiveBugLab onSendToWorkbench={handleSendFromLab} />
        )}

        {activeView === 'config' && (
          <SchemaConfigView
            model={model}
            onModelChange={setModel}
            temperature={temperature}
            onTemperatureChange={setTemperature}
            systemInstruction={systemInstruction}
            onSystemInstructionChange={setSystemInstruction}
            userInstruction={userInstruction}
            onUserInstructionChange={setUserInstruction}
          />
        )}

        {activeView === 'export' && (
          <ExportCodeView
            model={model}
            temperature={temperature}
            systemInstruction={systemInstruction}
          />
        )}
      </main>
    </div>
  );
}
