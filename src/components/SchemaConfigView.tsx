import React from 'react';
import { RotateCcw } from 'lucide-react';
import {
  DEFAULT_SYSTEM_INSTRUCTION,
  DEFAULT_USER_PROMPT_INSTRUCTION,
  GHOSTTESTER_JSON_SCHEMA,
  SupportedModel,
} from '../types/ghosttester';

interface SchemaConfigViewProps {
  model: SupportedModel;
  onModelChange: (model: SupportedModel) => void;
  temperature: number;
  onTemperatureChange: (temp: number) => void;
  systemInstruction: string;
  onSystemInstructionChange: (val: string) => void;
  userInstruction: string;
  onUserInstructionChange: (val: string) => void;
}

export const SchemaConfigView: React.FC<SchemaConfigViewProps> = ({
  model,
  onModelChange,
  temperature,
  onTemperatureChange,
  systemInstruction,
  onSystemInstructionChange,
  userInstruction,
  onUserInstructionChange,
}) => {
  return (
    <div className="mx-auto max-w-[1440px] px-6 py-8">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
          Model, System Instructions & Output Schema
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Configure the Gemini inference parameters, system rules, and deterministic JSON response contract used by CrackTheBug.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Model & Instructions */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Runtime Parameters
            </h2>

            <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="model-select"
                  className="block text-xs font-medium text-slate-700"
                >
                  Gemini Model
                </label>
                <select
                  id="model-select"
                  value={model}
                  onChange={(e) => onModelChange(e.target.value as SupportedModel)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none cursor-pointer"
                >
                  <option value="gemini-4-hydrogen">
                    gemini-4-hydrogen (Recommended for video + structured output)
                  </option>
                  <option value="gemini-3.1-flash-lite">
                    gemini-3.1-flash-lite (Ultra-fast lightweight tier)
                  </option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="temperature-range"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Temperature
                  </label>
                  <span className="font-mono text-xs text-slate-600 tabular-nums">
                    {model === 'gemini-3.1-flash-lite'
                      ? temperature.toFixed(1)
                      : 'Auto'}
                  </span>
                </div>
                <input
                  id="temperature-range"
                  type="range"
                  min={0}
                  max={1}
                  step={0.1}
                  disabled={model !== 'gemini-3.1-flash-lite'}
                  value={temperature}
                  onChange={(e) => onTemperatureChange(Number(e.target.value))}
                  className="mt-3 w-full accent-blue-600 disabled:opacity-40 cursor-pointer"
                />
                <p className="mt-1 text-xs text-slate-500">
                  {model === 'gemini-4-hydrogen'
                    ? 'Gemini 4 manages sampling automatically for deterministic schemas.'
                    : '0.2 keeps code patches deterministic.'}
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  System Instructions
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Enforces complete runnable files, timestamp correlation, and Playwright assertions
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSystemInstructionChange(DEFAULT_SYSTEM_INSTRUCTION)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Default</span>
              </button>
            </div>

            <textarea
              aria-label="System Instructions"
              value={systemInstruction}
              onChange={(e) => onSystemInstructionChange(e.target.value)}
              rows={12}
              className="mt-4 w-full rounded-lg border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs leading-relaxed text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Closing Prompt Directive
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Appended directly after &lt;repository_files&gt;
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUserInstructionChange(DEFAULT_USER_PROMPT_INSTRUCTION)
                }
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </div>

            <textarea
              aria-label="Closing Prompt Directive"
              value={userInstruction}
              onChange={(e) => onUserInstructionChange(e.target.value)}
              rows={3}
              className="mt-3 w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </section>
        </div>

        {/* Right: Structured Output JSON Schema */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Structured Output JSON Schema
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Enforced via <span className="font-mono text-slate-700">responseMimeType: &quot;application/json&quot;</span> and{' '}
            <span className="font-mono text-slate-700">responseSchema</span> on every run.
          </p>

          <pre className="mt-4 max-h-[640px] overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-200">
            {JSON.stringify(GHOSTTESTER_JSON_SCHEMA, null, 2)}
          </pre>
        </section>
      </div>
    </div>
  );
};
