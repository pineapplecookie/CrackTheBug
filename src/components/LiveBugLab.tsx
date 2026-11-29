import React, { useEffect, useState } from 'react';
import { ArrowRight, Film, Monitor, Smartphone } from 'lucide-react';
import { DEMO_PRESETS, DemoBugId } from '../types/ghosttester';
import { generateDemoBugVideo } from '../utils/sampleVideoRecorder';

interface LiveBugLabProps {
  onSendToWorkbench: (presetId: string, videoFile: File) => void;
}

const CATALOG_BOOKS = [
  { id: '1', name: 'React Testing Handbook' },
  { id: '2', name: 'Redux State Patterns' },
  { id: '3', name: 'Relay GraphQL Guide' },
];

export const LiveBugLab: React.FC<LiveBugLabProps> = ({
  onSendToWorkbench,
}) => {
  const [selectedScenario, setSelectedScenario] =
    useState<DemoBugId>('checkout-overlap');
  const [viewportMode, setViewportMode] = useState<'mobile' | 'desktop'>('mobile');

  // 1. Checkout Overlap state
  const [promoDismissed, setPromoDismissed] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);

  // 2. Coupon state
  const [couponInput, setCouponInput] = useState('');
  const [discountPct, setDiscountPct] = useState(0);
  const [appliedCode, setAppliedCode] = useState<string | null>(null);

  // 3. Search Race Condition state (intentionally buggy!)
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<typeof CATALOG_BOOKS>([]);

  // 4. Modal Backdrop Trap state (intentionally buggy!)
  const [modalOpen, setModalOpen] = useState(false);

  // 5. Cart NaN state (intentionally buggy!)
  const [cartQty, setCartQty] = useState<number>(2);

  const [lastFeedback, setLastFeedback] = useState<string | null>(null);
  const [capturePct, setCapturePct] = useState<number | null>(null);
  const [captureError, setCaptureError] = useState<string | null>(null);

  const activePreset =
    DEMO_PRESETS.find((p) => p.id === selectedScenario) ?? DEMO_PRESETS[0];

  useEffect(() => {
    if (selectedScenario !== 'search-race-condition') return;
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const q = searchQuery;
    const delay = q.length <= 2 ? 950 : 120;
    const timer = setTimeout(() => {
      const matched = CATALOG_BOOKS.filter((item) =>
        item.name.toLowerCase().includes(q.toLowerCase())
      );
      setSearchResults(matched);
      if (q.length <= 2 && searchQuery.length > 2) {
        setLastFeedback(
          `Race condition triggered: slow "${q}" response overwrote results for "${searchQuery}".`
        );
      }
    }, delay);
    // Intentionally omits clearTimeout to reproduce the real stale-response race bug
    void timer;
  }, [searchQuery, selectedScenario]);

  const handleBrokenCouponSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = couponInput.trim().toLowerCase();
    if (normalized === 'SAVE20') {
      setDiscountPct(20);
      setAppliedCode('SAVE20');
    } else {
      setLastFeedback(
        `Submitted "${couponInput || '(empty)'}" — normalized to "${normalized}", silently failed comparison against 'SAVE20'.`
      );
    }
  };

  const handleCaptureAndSend = async () => {
    setCaptureError(null);
    setCapturePct(0);
    try {
      const videoFile = await generateDemoBugVideo(selectedScenario, (pct) =>
        setCapturePct(pct)
      );
      onSendToWorkbench(selectedScenario, videoFile);
    } catch (err) {
      setCaptureError(
        err instanceof Error ? err.message : 'Failed to capture demo recording.'
      );
    } finally {
      setCapturePct(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-6 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Live Bug Lab
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Test 5 real broken components interactively, then capture a genuine WebM reproduction recording to send into the CrackTheBug workbench.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCaptureAndSend}
          disabled={capturePct !== null}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Film className="h-4 w-4" />
          <span>
            {capturePct !== null
              ? `Recording Demo (${capturePct}%)`
              : 'Capture 5s Repro & Open Workbench'}
          </span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {captureError && (
        <div
          role="alert"
          className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {captureError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Scenario Selector */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Select Reproducible Bug ({DEMO_PRESETS.length})
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Each sandbox runs the exact defective code from its repository preset.
            </p>

            <div className="mt-4 space-y-2.5">
              {DEMO_PRESETS.map((preset) => {
                const isSelected = preset.id === selectedScenario;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setSelectedScenario(preset.id);
                      setViewportMode(
                        preset.id === 'checkout-overlap' ? 'mobile' : 'desktop'
                      );
                      setOrderPlaced(false);
                      setPromoDismissed(false);
                      setModalOpen(false);
                      setSearchQuery('');
                      setSearchResults([]);
                      setCartQty(2);
                      setLastFeedback(null);
                    }}
                    className={`w-full rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/50'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {preset.name}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {preset.summary}
                    </p>
                    <p className="mt-2 font-mono text-xs text-slate-400">
                      {preset.category} · {preset.viewportLabel} · {preset.expectedBugTimestamp}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Included Files
            </h3>
            <ul className="mt-3 space-y-2 font-mono text-xs text-slate-600">
              {activePreset.files.map((f) => (
                <li
                  key={f.path}
                  className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0 last:pb-0"
                >
                  <span>{f.path}</span>
                  <span className="text-slate-400 tabular-nums">
                    {f.content.split('\n').length} lines
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right: Interactive Broken Preview Stage */}
        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
            <div className="font-mono text-xs text-slate-500">
              Sandbox Preview ·{' '}
              <span className="text-slate-800">
                {viewportMode === 'mobile' ? '375 × 520' : '100% Desktop'}
              </span>
            </div>

            <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setViewportMode('mobile')}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  viewportMode === 'mobile'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>375px Mobile</span>
              </button>
              <button
                type="button"
                onClick={() => setViewportMode('desktop')}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  viewportMode === 'desktop'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
                <span>Desktop</span>
              </button>
            </div>
          </div>

          <div className="flex justify-center bg-slate-100 p-8">
            <div
              className={`relative overflow-hidden rounded-lg border border-slate-300 bg-white transition-all duration-200 ${
                viewportMode === 'mobile'
                  ? 'w-[375px] h-[480px]'
                  : 'w-full max-w-2xl min-h-[420px]'
              }`}
            >
              {selectedScenario === 'checkout-overlap' && (
                <div className="relative flex h-full flex-col justify-between p-5">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Order Summary
                    </h2>
                    <p className="text-xs text-slate-500">
                      2 items · Express Shipping
                    </p>

                    <div className="mt-6 space-y-3 text-sm">
                      <div className="flex justify-between border-b border-slate-200 pb-3">
                        <span>Mechanical Keyboard (Tactile)</span>
                        <strong>$149.00</strong>
                      </div>
                      <div className="flex justify-between border-b border-slate-200 pb-3">
                        <span>Coiled USB-C Cable</span>
                        <strong>$29.00</strong>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 pt-4">
                    <div className="flex justify-between border-b border-slate-200 pb-2 text-sm">
                      <span>Total Due</span>
                      <strong>$178.00</strong>
                    </div>

                    <button
                      type="button"
                      onClick={() => setOrderPlaced(true)}
                      className="w-full rounded-lg bg-slate-900 px-5 py-3.5 text-sm font-semibold text-white cursor-pointer"
                    >
                      {orderPlaced ? 'Order Confirmed' : 'Complete Order'}
                    </button>
                  </div>

                  {!promoDismissed && (
                    <aside
                      onClick={() =>
                        setLastFeedback(
                          'Click intercepted by .sticky-promo-bar (z-index: 50) overlapping Complete Order!'
                        )
                      }
                      className="absolute inset-x-0 bottom-0 z-50 flex h-[76px] items-center justify-between bg-slate-800 px-4 text-xs text-slate-50"
                    >
                      <span className="pr-3">
                        Free expedited shipping unlocked for orders over $150
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPromoDismissed(true);
                          setLastFeedback(null);
                        }}
                        className="rounded border border-slate-500 px-2.5 py-1 text-blue-300 cursor-pointer shrink-0"
                      >
                        Hide
                      </button>
                    </aside>
                  )}
                </div>
              )}

              {selectedScenario === 'coupon-stale-state' && (
                <div className="mx-auto max-w-md p-8">
                  <h2 className="text-xl font-semibold text-slate-900 mb-4">
                    Checkout Total
                  </h2>
                  <form onSubmit={handleBrokenCouponSubmit} className="flex gap-2 mb-4">
                    <input
                      type="text"
                      aria-label="Discount code"
                      placeholder="Enter SAVE20"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      className="flex-1 rounded border border-slate-300 px-3 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white cursor-pointer"
                    >
                      Apply
                    </button>
                  </form>

                  {appliedCode && (
                    <p className="mb-2 text-sm text-emerald-700">
                      Applied {appliedCode} (20% off)
                    </p>
                  )}

                  <div className="flex justify-between border-t border-slate-200 pt-4 font-semibold text-slate-900">
                    <span>Total</span>
                    <span className="font-mono tabular-nums">
                      ${(200 - (200 * discountPct) / 100).toFixed(2)}
                    </span>
                  </div>
                </div>
              )}

              {selectedScenario === 'search-race-condition' && (
                <div className="mx-auto max-w-lg p-8">
                  <h2 className="text-xl font-semibold text-slate-900 mb-3">
                    Catalog Search
                  </h2>
                  <input
                    type="search"
                    aria-label="Search books"
                    placeholder='Type "react" quickly to trigger race...'
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full rounded border border-slate-300 px-3 py-2 text-sm mb-4"
                  />
                  <ul className="space-y-2">
                    {searchResults.map((item) => (
                      <li
                        key={item.id}
                        className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800"
                      >
                        {item.name}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {selectedScenario === 'modal-backdrop-trap' && (
                <div className="relative h-full min-h-[420px] p-8">
                  <h2 className="text-xl font-semibold text-slate-900 mb-4">
                    Workspace Settings
                  </h2>
                  <button
                    type="button"
                    onClick={() => setModalOpen(true)}
                    className="rounded bg-slate-900 px-4 py-2 text-sm font-medium text-white cursor-pointer"
                  >
                    Manage API Tokens
                  </button>

                  {modalOpen && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div
                        className="relative z-40 w-full max-w-sm rounded-lg bg-white p-6 shadow-xl"
                        role="dialog"
                        aria-modal="true"
                      >
                        <h3 className="text-lg font-semibold text-slate-900">
                          API Access Tokens
                        </h3>
                        <p className="mt-2 text-sm text-slate-600">
                          Tokens grant read-only access to CI artifacts.
                        </p>
                        <div className="mt-5 flex justify-end">
                          <button
                            type="button"
                            onClick={() => setModalOpen(false)}
                            className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white"
                          >
                            Close
                          </button>
                        </div>
                      </div>
                      {/* Intentionally layered above modal card (z-50 > z-40) */}
                      <div
                        onClick={() =>
                          setLastFeedback(
                            'Click blocked: .modal-backdrop (z-50) sits above .modal-card (z-40) and ignores clicks/Escape!'
                          )
                        }
                        className="absolute inset-0 z-50 bg-slate-900/55 cursor-not-allowed"
                      />
                    </div>
                  )}
                </div>
              )}

              {selectedScenario === 'cart-nan-pagination' && (
                <div className="mx-auto max-w-md p-8">
                  <h2 className="text-lg font-semibold text-slate-900 mb-4">
                    Shopping Cart
                  </h2>
                  <div className="flex items-center justify-between gap-4 mb-4">
                    <div>
                      <p className="font-medium text-slate-900">Pro Desk Mat</p>
                      <p className="text-xs text-slate-500">$45.00 each</p>
                    </div>
                    <input
                      type="number"
                      aria-label="Quantity"
                      value={Number.isNaN(cartQty) ? '' : cartQty}
                      onChange={(e) => {
                        const parsed = parseInt(e.target.value, 10);
                        setCartQty(parsed);
                        if (Number.isNaN(parsed) || parsed < 0) {
                          setLastFeedback(
                            `Invalid quantity (${parsed}) stored directly in state -> Subtotal broke!`
                          );
                        } else {
                          setLastFeedback(null);
                        }
                      }}
                      className="w-20 rounded border border-slate-300 px-2.5 py-1.5 text-right font-mono text-sm"
                    />
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-3 font-semibold text-slate-900">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">
                      ${(cartQty * 45).toFixed(2)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-slate-200 px-5 py-3 text-xs text-slate-600 flex items-center justify-between gap-3">
            {lastFeedback ? (
              <span className="font-medium text-red-700">{lastFeedback}</span>
            ) : (
              <span>
                {selectedScenario === 'checkout-overlap' &&
                  'Try clicking Complete Order in 375px Mobile view to trigger overlap.'}
                {selectedScenario === 'coupon-stale-state' &&
                  'Type SAVE20 and click Apply to observe silent failure.'}
                {selectedScenario === 'search-race-condition' &&
                  'Type "react" quickly — the slower 2-char "re" query overwrites it.'}
                {selectedScenario === 'modal-backdrop-trap' &&
                  'Open the modal and try clicking Close (blocked by z-50 backdrop).'}
                {selectedScenario === 'cart-nan-pagination' &&
                  'Clear the quantity input (Backspace) or enter -2 to see $NaN / negative total.'}
              </span>
            )}
            {selectedScenario === 'modal-backdrop-trap' && modalOpen && (
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setLastFeedback(null);
                }}
                className="text-blue-600 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Force Reset Modal
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
