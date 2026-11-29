import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  Download,
  FileCheck2,
  FlaskConical,
  GitPullRequest,
} from 'lucide-react';
import {
  DiagnosisResponseMeta,
  GhostTesterDiagnosis,
  RepoFile,
} from '../types/ghosttester';
import { computeLineDiff, parseTimestampToSeconds } from '../utils/diff';

interface DiagnosisPanelProps {
  diagnosis: GhostTesterDiagnosis | null;
  meta: DiagnosisResponseMeta | null;
  isAnalyzing: boolean;
  error: string | null;
  repoFiles: RepoFile[];
  onJumpToTimestamp: (seconds: number) => void;
  onApplyPatchToEditor: (targetPath: string, patchedCode: string) => void;
}

type ResultTab = 'patch' | 'playwright' | 'json';
type PatchViewMode = 'diff' | 'full';

export const DiagnosisPanel: React.FC<DiagnosisPanelProps> = ({
  diagnosis,
  meta,
  isAnalyzing,
  error,
  repoFiles,
  onJumpToTimestamp,
  onApplyPatchToEditor,
}) => {
  const [activeTab, setActiveTab] = useState<ResultTab>('patch');
  const [patchViewMode, setPatchViewMode] = useState<PatchViewMode>('diff');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [appliedPatch, setAppliedPatch] = useState(false);

  const matchingOriginalFile = useMemo(() => {
    if (!diagnosis) return null;
    const normalizedTarget = diagnosis.targetFilePath.trim();
    return (
      repoFiles.find((f) => f.path.trim() === normalizedTarget) ??
      repoFiles.find((f) => f.path.endsWith(normalizedTarget)) ??
      null
    );
  }, [diagnosis, repoFiles]);

  const diffLines = useMemo(() => {
    if (!diagnosis) return [];
    const originalContent = matchingOriginalFile?.content ?? '';
    return computeLineDiff(originalContent, diagnosis.patchedFileCode);
  }, [diagnosis, matchingOriginalFile]);

  const diffStats = useMemo(() => {
    let added = 0;
    let removed = 0;
    for (const line of diffLines) {
      if (line.type === 'add') added++;
      if (line.type === 'remove') removed++;
    }
    return { added, removed };
  }, [diffLines]);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const handleDownload = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isAnalyzing) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Analyzing Recording & Source Repository
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Correlating video frames and timestamps against repository code
            </p>
          </div>
          <span className="font-mono text-xs text-blue-600">Running</span>
        </div>

        <div className="space-y-4 animate-pulse">
          <div className="h-7 w-3/4 rounded bg-slate-100" />
          <div className="h-20 w-full rounded bg-slate-100" />
          <div className="h-72 w-full rounded bg-slate-100" />
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section
        role="alert"
        className="rounded-xl border border-red-200 bg-white p-6"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div className="space-y-1.5">
            <h2 className="font-display text-sm font-semibold text-red-900">
              Diagnosis Request Failed
            </h2>
            <p className="text-sm text-red-700 leading-relaxed">{error}</p>
          </div>
        </div>
      </section>
    );
  }

  if (!diagnosis) {
    return (
      <section className="flex min-h-[540px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700">
          <GitPullRequest className="h-6 w-6" />
        </div>
        <h2 className="font-display text-base font-semibold text-slate-900">
          Ready for Autonomous Diagnosis
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500">
          Attach or record a screen capture on the left, confirm the source files in{' '}
          <span className="font-mono text-xs text-slate-700">&lt;repository_files&gt;</span>,
          and click <strong className="font-medium text-slate-900">Run Diagnosis</strong>.
        </p>

        <div className="mt-8 grid w-full max-w-lg grid-cols-1 gap-3 border-t border-slate-100 pt-6 text-left sm:grid-cols-3">
          <div>
            <p className="text-xs font-semibold text-slate-900">1. Root Cause</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Pinpoints video timestamp and exact component bug
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-900">2. Full Patch</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Outputs complete ready-to-commit file with line diff
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-900">3. Playwright Test</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Generates self-contained repro.spec.ts verification
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      {/* Diagnosis Summary Header */}
      <div className="border-b border-slate-200 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-medium text-slate-700">Structured PR Diagnosis</span>
            {meta && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{meta.model}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {(meta.latencyMs / 1000).toFixed(2)}s
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              onJumpToTimestamp(parseTimestampToSeconds(diagnosis.videoTimestamp))
            }
            className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 font-mono text-xs font-medium text-blue-700 transition-colors hover:bg-blue-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Clock className="h-3.5 w-3.5" />
            <span>Jump to {diagnosis.videoTimestamp}</span>
          </button>
        </div>

        <h2 className="mt-2.5 font-display text-lg font-semibold text-slate-900 text-balance">
          {diagnosis.bugTitle}
        </h2>

        <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700">
          <div>
            <h3 className="text-xs font-semibold text-slate-500">
              Root Cause Analysis
            </h3>
            <p className="mt-1">{diagnosis.rootCauseAnalysis}</p>
          </div>

          {diagnosis.uxFrictionNote && (
            <div className="border-t border-slate-100 pt-3">
              <h3 className="text-xs font-semibold text-slate-500">
                UX Friction Observation
              </h3>
              <p className="mt-1 text-slate-600">{diagnosis.uxFrictionNote}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span className="font-semibold text-slate-500">
              Verification Checks:
            </span>
            <span
              className={
                diagnosis.patchedFileCode.split('\n').length > 3
                  ? 'text-emerald-700 font-medium'
                  : 'text-amber-700 font-medium'
              }
            >
              {diagnosis.patchedFileCode.split('\n').length > 3
                ? `Multi-line patch (${diagnosis.patchedFileCode.split('\n').length} lines)`
                : 'Single-line patch'}
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={
                !/\/\/\s*\.\.\./.test(diagnosis.patchedFileCode)
                  ? 'text-emerald-700 font-medium'
                  : 'text-amber-700 font-medium'
              }
            >
              {!/\/\/\s*\.\.\./.test(diagnosis.patchedFileCode)
                ? 'Zero placeholders'
                : 'Contains ellipsis placeholder'}
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={
                diagnosis.playwrightTestCode.includes('@playwright/test') &&
                diagnosis.playwrightTestCode.includes('expect(')
                  ? 'text-emerald-700 font-medium'
                  : 'text-amber-700 font-medium'
              }
            >
              {diagnosis.playwrightTestCode.includes('@playwright/test') &&
              diagnosis.playwrightTestCode.includes('expect(')
                ? 'Playwright assertions verified'
                : 'Check Playwright test syntax'}
            </span>
          </div>
        </div>
      </div>

      {/* Output Artifact Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-2.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('patch')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'patch'
                ? 'bg-white text-slate-900 border border-slate-200'
                : 'text-slate-600 hover:text-slate-900 border border-transparent'
            }`}
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            <span>Patched Code</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('playwright')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'playwright'
                ? 'bg-white text-slate-900 border border-slate-200'
                : 'text-slate-600 hover:text-slate-900 border border-transparent'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            <span>repro.spec.ts</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('json')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'json'
                ? 'bg-white text-slate-900 border border-slate-200'
                : 'text-slate-600 hover:text-slate-900 border border-transparent'
            }`}
          >
            <span>Raw JSON</span>
          </button>
        </div>

        {activeTab === 'patch' && (
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-md border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setPatchViewMode('diff')}
                className={`rounded px-2 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  patchViewMode === 'diff'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Diff
              </button>
              <button
                type="button"
                onClick={() => setPatchViewMode('full')}
                className={`rounded px-2 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  patchViewMode === 'full'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Full File
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onApplyPatchToEditor(
                  diagnosis.targetFilePath,
                  diagnosis.patchedFileCode
                );
                setAppliedPatch(true);
                setTimeout(() => setAppliedPatch(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {appliedPatch ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Applied</span>
                </>
              ) : (
                <span>Apply to Editor</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleCopy('patch', diagnosis.patchedFileCode)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedKey === 'patch' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        )}

        {activeTab === 'playwright' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopy('playwright', diagnosis.playwrightTestCode)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedKey === 'playwright' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Test</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                handleDownload('repro.spec.ts', diagnosis.playwrightTestCode)
              }
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </button>
          </div>
        )}

        {activeTab === 'json' && (
          <button
            type="button"
            onClick={() =>
              handleCopy('json', JSON.stringify(diagnosis, null, 2))
            }
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedKey === 'json' ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy JSON</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Tab Content */}
      <div className="p-5">
        {activeTab === 'patch' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono font-medium text-slate-800">
                {diagnosis.targetFilePath}
              </span>
              <span className="font-mono tabular-nums text-slate-500">
                <span className="text-emerald-700">+{diffStats.added}</span>
                {' / '}
                <span className="text-red-700">-{diffStats.removed}</span>
                {!matchingOriginalFile && ' · new or unmatched file path'}
              </span>
            </div>

            {patchViewMode === 'diff' ? (
              <div className="max-h-[540px] overflow-auto rounded-lg border border-slate-800 bg-slate-950 font-mono text-xs leading-relaxed">
                {diffLines.map((line, idx) => (
                  <div
                    key={idx}
                    className={`flex px-3 py-0.5 ${
                      line.type === 'add'
                        ? 'bg-emerald-950/60 text-emerald-200'
                        : line.type === 'remove'
                          ? 'bg-red-950/60 text-red-200'
                          : 'text-slate-300'
                    }`}
                  >
                    <span className="w-9 shrink-0 select-none text-right pr-2 text-slate-500 tabular-nums">
                      {line.oldLineNumber ?? ''}
                    </span>
                    <span className="w-9 shrink-0 select-none text-right pr-3 text-slate-500 tabular-nums">
                      {line.newLineNumber ?? ''}
                    </span>
                    <span className="w-4 shrink-0 select-none font-semibold">
                      {line.type === 'add'
                        ? '+'
                        : line.type === 'remove'
                          ? '-'
                          : ' '}
                    </span>
                    <span className="whitespace-pre">{line.text}</span>
                  </div>
                ))}
              </div>
            ) : (
              <pre className="max-h-[540px] overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
                {diagnosis.patchedFileCode}
              </pre>
            )}
          </div>
        )}

        {activeTab === 'playwright' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-mono font-medium text-slate-800">
                tests/repro.spec.ts
              </span>
              <span>@playwright/test</span>
            </div>
            <pre className="max-h-[540px] overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
              {diagnosis.playwrightTestCode}
            </pre>
          </div>
        )}

        {activeTab === 'json' && (
          <pre className="max-h-[540px] overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
            {JSON.stringify(diagnosis, null, 2)}
          </pre>
        )}
      </div>
    </section>
  );
};
