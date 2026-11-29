import React, { useMemo, useState } from 'react';
import { Code2, FileCode2, Plus, Trash2 } from 'lucide-react';
import { DEMO_PRESETS, RepoFile } from '../types/ghosttester';

interface RepositoryEditorProps {
  files: RepoFile[];
  activeFileId: string;
  activePresetId: string;
  onSelectFile: (id: string) => void;
  onUpdateFileContent: (id: string, content: string) => void;
  onUpdateFilePath: (id: string, path: string) => void;
  onAddFile: (path: string) => void;
  onRemoveFile: (id: string) => void;
  onLoadPreset: (presetId: string) => void;
  userInstruction: string;
}

export const RepositoryEditor: React.FC<RepositoryEditorProps> = ({
  files,
  activeFileId,
  activePresetId,
  onSelectFile,
  onUpdateFileContent,
  onUpdateFilePath,
  onAddFile,
  onRemoveFile,
  onLoadPreset,
  userInstruction,
}) => {
  const [showAddInput, setShowAddInput] = useState(false);
  const [newFilePath, setNewFilePath] = useState('');
  const [showXmlPreview, setShowXmlPreview] = useState(false);

  const activeFile = files.find((f) => f.id === activeFileId) ?? files[0];

  const totalLines = useMemo(
    () =>
      files.reduce(
        (acc, file) => acc + file.content.split('\n').length,
        0
      ),
    [files]
  );

  const xmlPreview = useMemo(() => {
    const blocks = files
      .map((f) => `<file path="${f.path}">\n${f.content}\n</file>`)
      .join('\n');
    return `<repository_files>\n${blocks}\n</repository_files>\n\n${userInstruction}`;
  }, [files, userInstruction]);

  const handleCreateFile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFilePath.trim();
    if (!trimmed) return;
    onAddFile(trimmed);
    setNewFilePath('');
    setShowAddInput(false);
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Repository Source Context
          </h2>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            {files.length} {files.length === 1 ? 'file' : 'files'} · {totalLines} lines
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="preset-select" className="sr-only">
            Demo repository preset
          </label>
          <select
            id="preset-select"
            value={activePresetId}
            onChange={(e) => onLoadPreset(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none cursor-pointer"
          >
            {DEMO_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                Preset: {preset.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowXmlPreview((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showXmlPreview
                ? 'border-blue-600 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>{showXmlPreview ? 'Code Editor' : 'XML Prompt'}</span>
          </button>
        </div>
      </div>

      {/* File Tabs */}
      {!showXmlPreview && (
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 px-3 py-2">
          {files.map((file) => {
            const isActive = file.id === activeFile?.id;
            return (
              <div
                key={file.id}
                className={`group flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-mono transition-colors ${
                  isActive
                    ? 'bg-white text-slate-900 border border-slate-200'
                    : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 border border-transparent'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectFile(file.id)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <FileCode2 className="h-3.5 w-3.5 text-slate-400" />
                  <span>{file.path}</span>
                </button>
                {files.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove ${file.path}`}
                    onClick={() => onRemoveFile(file.id)}
                    className="ml-1 rounded p-0.5 text-slate-400 opacity-70 hover:bg-slate-100 hover:text-red-600 hover:opacity-100 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}

          {showAddInput ? (
            <form onSubmit={handleCreateFile} className="flex items-center gap-1.5 ml-1">
              <input
                type="text"
                value={newFilePath}
                onChange={(e) => setNewFilePath(e.target.value)}
                placeholder="src/components/Cart.tsx"
                autoFocus
                className="w-48 rounded border border-blue-500 bg-white px-2 py-1 font-mono text-xs text-slate-900 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded bg-blue-600 px-2 py-1 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAddInput(false);
                  setNewFilePath('');
                }}
                className="rounded px-2 py-1 text-xs text-slate-600 hover:bg-slate-200 cursor-pointer"
              >
                Cancel
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setShowAddInput(true)}
              className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add File</span>
            </button>
          )}
        </div>
      )}

      {/* Editor Body */}
      <div className="p-4">
        {showXmlPreview ? (
          <div className="space-y-2">
            <p className="text-xs text-slate-500">
              Exact XML context payload attached after the video stream in the Gemini request:
            </p>
            <pre className="max-h-[420px] overflow-auto rounded-lg bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-200">
              {xmlPreview}
            </pre>
          </div>
        ) : activeFile ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="active-file-path" className="text-xs font-medium text-slate-500">
                Relative Path
              </label>
              <input
                id="active-file-path"
                type="text"
                value={activeFile.path}
                onChange={(e) => onUpdateFilePath(activeFile.id, e.target.value)}
                className="flex-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <textarea
              aria-label={`Code editor for ${activeFile.path}`}
              value={activeFile.content}
              onChange={(e) => onUpdateFileContent(activeFile.id, e.target.value)}
              spellCheck={false}
              rows={15}
              className="w-full resize-y rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 focus:border-blue-600 focus:outline-none"
            />
          </div>
        ) : null}
      </div>
    </section>
  );
};
