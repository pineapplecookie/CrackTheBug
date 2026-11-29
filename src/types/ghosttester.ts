export type SupportedModel = 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';

export type DemoBugId =
  | 'checkout-overlap'
  | 'coupon-stale-state'
  | 'search-race-condition'
  | 'modal-backdrop-trap'
  | 'cart-nan-pagination';

export interface RepoFile {
  id: string;
  path: string;
  content: string;
}

export interface GhostTesterDiagnosis {
  bugTitle: string;
  videoTimestamp: string;
  rootCauseAnalysis: string;
  uxFrictionNote?: string;
  targetFilePath: string;
  patchedFileCode: string;
  playwrightTestCode: string;
}

export interface DiagnosisResponseMeta {
  model: SupportedModel;
  latencyMs: number;
  fileCount: number;
  videoSizeBytes: number;
  usedFilesApi: boolean;
}

export interface DemoPreset {
  id: DemoBugId;
  name: string;
  category: string;
  summary: string;
  viewportLabel: string;
  expectedBugTimestamp: string;
  files: Array<{ path: string; content: string }>;
}

export const DEFAULT_SYSTEM_INSTRUCTION = `You are CrackTheBug, an autonomous Senior QA & Full-Stack Debugging Agent.

Your task is to analyze a screen-recording video (including any user voice narration) alongside the provided source code repository, pinpoint the exact root cause of the UI/logic bug, generate a Playwright reproduction test, and output the complete fixed code file.

Rules:
1. Correlate visual events and timestamps in the video (clicks, viewport resizes, overlapping elements, error states, spoken complaints) with the exact component and line of code in the repository.
2. Output the COMPLETE, multi-line, properly formatted, runnable contents of the patched target file—preserving all existing classes, imports, and unrelated lines. Never minify onto one line and never use placeholders like "// ... rest of code".
3. Write a clean, self-contained Playwright test (\`@playwright/test\`) that reproduces the exact user actions and viewport dimensions seen in the video and asserts that the bug is resolved.
4. Identify UX friction even if no crash occurred (e.g., hidden buttons, unresponsive states, unclear errors).
5. Strictly adhere to the required JSON response schema.`;

export const DEFAULT_USER_PROMPT_INSTRUCTION =
  'Based on the attached screen recording and repository files above, diagnose the visual or functional bug shown in the video, generate a Playwright reproduction test, and provide the complete patched file to fix the issue.';

export const GHOSTTESTER_JSON_SCHEMA = {
  type: 'object',
  properties: {
    bugTitle: {
      type: 'string',
      description: 'Short, clear GitHub Pull Request title describing the bug fix',
    },
    videoTimestamp: {
      type: 'string',
      description: 'Exact timestamp in the video where the bug occurs (e.g., 0:04)',
    },
    rootCauseAnalysis: {
      type: 'string',
      description: 'Clear technical explanation of what broke in the video and why it happened in the code',
    },
    uxFrictionNote: {
      type: 'string',
      description: 'Optional proactive UX improvement spotted from user cursor behavior or layout',
    },
    targetFilePath: {
      type: 'string',
      description: 'Exact relative file path in the repository that needs to be modified (e.g., src/components/CheckoutButton.tsx)',
    },
    patchedFileCode: {
      type: 'string',
      description: 'The complete, multi-line, properly formatted, ready-to-commit code for targetFilePath with all original lines preserved and the bug fixed',
    },
    playwrightTestCode: {
      type: 'string',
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

export const DEMO_PRESETS: DemoPreset[] = [
  {
    id: 'checkout-overlap',
    name: 'Mobile Checkout Sticky Overlap',
    category: 'Layout & Z-Index',
    summary:
      'Fixed promo bar intercepts pointer events on the Complete Order button at 375px width.',
    viewportLabel: '375 × 667 mobile',
    expectedBugTimestamp: '0:03',
    files: [
      {
        path: 'src/app/page.tsx',
        content: `'use client';

import React, { useState } from 'react';

export default function CheckoutPage() {
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [promoDismissed, setPromoDismissed] = useState(false);

  return (
    <main className="checkout-shell">
      <header className="checkout-header">
        <h1>Order Summary</h1>
        <p className="subtitle">2 items · Express Shipping</p>
      </header>

      <section className="cart-items">
        <div className="cart-row">
          <span>Mechanical Keyboard (Tactile)</span>
          <strong>$149.00</strong>
        </div>
        <div className="cart-row">
          <span>Coiled USB-C Cable</span>
          <strong>$29.00</strong>
        </div>
      </section>

      <div className="checkout-actions">
        <div className="total-line">
          <span>Total Due</span>
          <strong>$178.00</strong>
        </div>
        <button
          type="button"
          data-testid="complete-order-btn"
          className="primary-checkout-btn"
          onClick={() => setOrderPlaced(true)}
        >
          {orderPlaced ? 'Order Confirmed' : 'Complete Order'}
        </button>
      </div>

      {!promoDismissed && (
        <aside className="sticky-promo-bar" role="region" aria-label="Shipping promotion">
          <span>Free expedited shipping unlocked for orders over $150</span>
          <button
            type="button"
            className="promo-dismiss"
            onClick={() => setPromoDismissed(true)}
          >
            Hide
          </button>
        </aside>
      )}
    </main>
  );
}`,
      },
      {
        path: 'src/app/globals.css',
        content: `.checkout-shell {
  max-width: 480px;
  margin: 0 auto;
  padding: 24px 16px;
  font-family: system-ui, -apple-system, sans-serif;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.cart-items {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 24px 0;
}

.cart-row,
.total-line {
  display: flex;
  justify-content: space-between;
  padding: 12px 0;
  border-bottom: 1px solid #e2e8f0;
}

.primary-checkout-btn {
  width: 100%;
  padding: 14px 20px;
  background: #0f172a;
  color: #ffffff;
  font-weight: 600;
  border: none;
  border-radius: 8px;
  cursor: pointer;
}

/* BUG: Fixed bottom bar has higher z-index and overlaps .primary-checkout-btn on short/mobile viewports without bottom padding on .checkout-shell */
.sticky-promo-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 50;
  height: 76px;
  background: #1e293b;
  color: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  font-size: 13px;
}

.promo-dismiss {
  background: transparent;
  color: #93c5fd;
  border: 1px solid #475569;
  padding: 6px 12px;
  border-radius: 6px;
  cursor: pointer;
}`,
      },
    ],
  },
  {
    id: 'coupon-stale-state',
    name: 'Coupon Form Silent Failure',
    category: 'Logic & Feedback',
    summary:
      'Apply Discount button compares lowercased input against uppercase literal and shows no error.',
    viewportLabel: '1280 × 720 desktop',
    expectedBugTimestamp: '0:04',
    files: [
      {
        path: 'src/app/page.tsx',
        content: `'use client';

import React, { useState } from 'react';

export default function CouponCheckoutPage() {
  const [couponInput, setCouponInput] = useState('');
  const [discountPct, setDiscountPct] = useState(0);
  const [appliedCode, setAppliedCode] = useState<string | null>(null);

  const subtotal = 200;
  const total = subtotal - (subtotal * discountPct) / 100;

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = couponInput.trim().toLowerCase();
    // BUG: Compares lowercase normalized string against uppercase literal 'SAVE20'
    // and never surfaces an error message when code is invalid.
    if (normalized === 'SAVE20') {
      setDiscountPct(20);
      setAppliedCode('SAVE20');
    }
  };

  return (
    <main className="p-8 max-w-md mx-auto">
      <h1 className="text-xl font-semibold mb-4">Checkout Total</h1>
      <form onSubmit={handleApplyCoupon} className="flex gap-2 mb-4">
        <input
          type="text"
          aria-label="Discount code"
          placeholder="Enter SAVE20"
          value={couponInput}
          onChange={(e) => setCouponInput(e.target.value)}
          className="border border-slate-300 rounded px-3 py-2 flex-1"
        />
        <button
          type="submit"
          className="bg-blue-600 text-white px-4 py-2 rounded font-medium"
        >
          Apply
        </button>
      </form>

      {appliedCode && (
        <p className="text-sm text-green-700 mb-2">
          Applied {appliedCode} (20% off)
        </p>
      )}

      <div className="border-t pt-4 flex justify-between font-semibold">
        <span>Total</span>
        <span data-testid="checkout-total">\${total.toFixed(2)}</span>
      </div>
    </main>
  );
}`,
      },
      {
        path: 'src/app/globals.css',
        content: `@import "tailwindcss";

body {
  background-color: #f8fafc;
  color: #0f172a;
}`,
      },
    ],
  },
  {
    id: 'search-race-condition',
    name: 'Async Search Race Condition',
    category: 'Concurrency & Effects',
    summary:
      'Slow earlier search response ("re") resolves after fast later query ("react") and overwrites results.',
    viewportLabel: '1280 × 720 desktop',
    expectedBugTimestamp: '0:03',
    files: [
      {
        path: 'src/components/CatalogSearch.tsx',
        content: `'use client';

import React, { useEffect, useState } from 'react';

interface Product {
  id: string;
  name: string;
}

async function fetchProducts(query: string): Promise<Product[]> {
  // Simulated network latency: shorter queries take longer on the backend
  const delay = query.length <= 2 ? 900 : 120;
  await new Promise((r) => setTimeout(r, delay));
  const catalog: Product[] = [
    { id: '1', name: 'React Testing Handbook' },
    { id: '2', name: 'Redux State Patterns' },
    { id: '3', name: 'Relay GraphQL Guide' },
  ];
  return catalog.filter((item) =>
    item.name.toLowerCase().includes(query.toLowerCase())
  );
}

export default function CatalogSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    // BUG: Missing cancellation / AbortController / ignore flag.
    // Slow response for "re" resolves after "react" and overwrites the newer list.
    fetchProducts(query).then((data) => {
      setResults(data);
    });
  }, [query]);

  return (
    <main className="p-8 max-w-lg mx-auto">
      <h1 className="text-xl font-semibold mb-3">Catalog Search</h1>
      <input
        type="search"
        aria-label="Search books"
        placeholder="Type react..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="w-full border border-slate-300 rounded px-3 py-2 mb-4"
      />
      <ul data-testid="search-results" className="space-y-2">
        {results.map((item) => (
          <li key={item.id} className="border rounded px-3 py-2 bg-white">
            {item.name}
          </li>
        ))}
      </ul>
    </main>
  );
}`,
      },
    ],
  },
  {
    id: 'modal-backdrop-trap',
    name: 'Unclosable Modal & Backdrop Z-Index',
    category: 'Accessibility & DOM',
    summary:
      'Backdrop sits above modal dialog (z-50 > z-40), blocking Close button and ignoring Escape key.',
    viewportLabel: '1280 × 720 desktop',
    expectedBugTimestamp: '0:03',
    files: [
      {
        path: 'src/components/AccountSettingsModal.tsx',
        content: `'use client';

import React, { useState } from 'react';

export default function AccountSettingsModal() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <main className="p-8 max-w-lg mx-auto">
      <h1 className="text-xl font-semibold mb-4">Workspace Settings</h1>
      <button
        type="button"
        data-testid="open-modal-btn"
        onClick={() => setIsOpen(true)}
        className="rounded bg-slate-900 px-4 py-2 text-sm font-medium text-white"
      >
        Manage API Tokens
      </button>

      {isOpen && (
        <div className="modal-root">
          {/* BUG: Backdrop has higher z-index (50) than .modal-card (40), intercepting all clicks, and Escape key is never handled */}
          <div className="modal-backdrop" aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            className="modal-card"
          >
            <h2 id="modal-title" className="text-lg font-semibold">
              API Access Tokens
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Tokens grant read-only access to CI artifacts.
            </p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                data-testid="close-modal-btn"
                onClick={() => setIsOpen(false)}
                className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}`,
      },
      {
        path: 'src/app/globals.css',
        content: `.modal-root {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(15, 23, 42, 0.55);
}

.modal-card {
  position: relative;
  z-index: 40;
  width: 100%;
  max-width: 420px;
  border-radius: 10px;
  background: #ffffff;
  padding: 24px;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.25);
}`,
      },
    ],
  },
  {
    id: 'cart-nan-pagination',
    name: 'Cart Quantity NaN Crash',
    category: 'State & Validation',
    summary:
      'Clearing quantity input stores NaN into state, turning order total into $NaN and allowing negative totals.',
    viewportLabel: '1280 × 720 desktop',
    expectedBugTimestamp: '0:03',
    files: [
      {
        path: 'src/components/CartQuantity.tsx',
        content: `'use client';

import React, { useState } from 'react';

export default function CartQuantity() {
  const [quantity, setQuantity] = useState<number>(2);
  const unitPrice = 45;

  // BUG: parseInt("", 10) produces NaN, which is stored in state and renders "$NaN".
  // Also lacks min=1 clamping so negative numbers produce negative totals.
  const handleQuantityChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const parsed = parseInt(e.target.value, 10);
    setQuantity(parsed);
  };

  const total = quantity * unitPrice;

  return (
    <main className="p-8 max-w-md mx-auto bg-white rounded-lg border border-slate-200">
      <h1 className="text-lg font-semibold mb-4">Shopping Cart</h1>
      <div className="flex items-center justify-between gap-4 mb-4">
        <div>
          <p className="font-medium">Pro Desk Mat</p>
          <p className="text-xs text-slate-500">$45.00 each</p>
        </div>
        <input
          type="number"
          aria-label="Quantity"
          data-testid="qty-input"
          value={Number.isNaN(quantity) ? '' : quantity}
          onChange={handleQuantityChange}
          className="w-20 border border-slate-300 rounded px-2.5 py-1.5 text-right"
        />
      </div>
      <div className="border-t pt-3 flex justify-between font-semibold">
        <span>Subtotal</span>
        <span data-testid="cart-subtotal">\${total.toFixed(2)}</span>
      </div>
    </main>
  );
}`,
      },
    ],
  },
];
