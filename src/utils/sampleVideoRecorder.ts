import { DemoBugId } from '../types/ghosttester';

export type DemoVideoScenario = DemoBugId;

function pickSupportedMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return 'video/webm';
}

function drawCursor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  clicking: boolean,
  rippleProgress: number
) {
  if (rippleProgress > 0 && rippleProgress < 1) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 8 + rippleProgress * 22, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(220, 38, 38, ${1 - rippleProgress})`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, y);
  if (clicking) {
    ctx.scale(0.88, 0.88);
  }
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 20);
  ctx.lineTo(5, 15);
  ctx.lineTo(10, 23);
  ctx.lineTo(13, 21);
  ctx.lineTo(8, 13);
  ctx.lineTo(15, 13);
  ctx.closePath();
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

function drawBrowserChrome(
  ctx: CanvasRenderingContext2D,
  width: number,
  urlAndViewport: string,
  elapsedSec: number
) {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, width, 44);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 13px monospace';
  ctx.fillText(urlAndViewport, 20, 27);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 13px monospace';
  const sec = Math.floor(elapsedSec);
  ctx.fillText(`0:0${sec}`, width - 54, 27);
}

function drawCheckoutOverlapFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  elapsedSec: number
) {
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, width, height);
  drawBrowserChrome(
    ctx,
    width,
    'localhost:3000/checkout   ·   Viewport: 375 × 667 (Mobile)',
    elapsedSec
  );

  const phoneW = 300;
  const phoneH = 440;
  const phoneX = (width - phoneW) / 2;
  const phoneY = 64;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(phoneX, phoneY, phoneW, phoneH);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(phoneX, phoneY, phoneW, phoneH);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 20px sans-serif';
  ctx.fillText('Order Summary', phoneX + 20, phoneY + 42);
  ctx.fillStyle = '#64748b';
  ctx.font = '400 13px sans-serif';
  ctx.fillText('2 items · Express Shipping', phoneX + 20, phoneY + 64);

  const items = [
    ['Mechanical Keyboard (Tactile)', '$149.00'],
    ['Coiled USB-C Cable', '$29.00'],
  ];
  items.forEach(([name, price], idx) => {
    const rowY = phoneY + 106 + idx * 46;
    ctx.fillStyle = '#1e293b';
    ctx.font = '400 13px sans-serif';
    ctx.fillText(name, phoneX + 20, rowY);
    ctx.font = '600 13px sans-serif';
    ctx.fillText(price, phoneX + phoneW - 72, rowY);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(phoneX + 20, rowY + 14);
    ctx.lineTo(phoneX + phoneW - 20, rowY + 14);
    ctx.stroke();
  });

  ctx.fillStyle = '#0f172a';
  ctx.font = '600 14px sans-serif';
  ctx.fillText('Total Due', phoneX + 20, phoneY + 332);
  ctx.fillText('$178.00', phoneX + phoneW - 76, phoneY + 332);

  const btnX = phoneX + 20;
  const btnY = phoneY + 356;
  const btnW = phoneW - 40;
  const btnH = 44;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(btnX, btnY, btnW, btnH);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 14px sans-serif';
  ctx.fillText('Complete Order', btnX + 76, btnY + 27);

  const barY = phoneY + phoneH - 68;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(phoneX, barY, phoneW, 68);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '400 12px sans-serif';
  ctx.fillText('Free expedited shipping unlocked', phoneX + 14, barY + 28);
  ctx.fillText('for orders over $150', phoneX + 14, barY + 46);

  ctx.strokeStyle = '#475569';
  ctx.strokeRect(phoneX + phoneW - 64, barY + 18, 50, 28);
  ctx.fillStyle = '#93c5fd';
  ctx.font = '500 12px sans-serif';
  ctx.fillText('Hide', phoneX + phoneW - 51, barY + 36);

  let cursorX = phoneX + 150;
  let cursorY = phoneY + 180;
  let clicking = false;
  let ripple = 0;

  if (elapsedSec < 2.2) {
    const t = Math.min(1, elapsedSec / 2.2);
    cursorX = phoneX + 150 + t * 8;
    cursorY = phoneY + 180 + t * 204;
  } else {
    cursorX = phoneX + 158;
    cursorY = phoneY + 384;
    if (elapsedSec >= 2.6 && elapsedSec <= 3.3) {
      clicking = elapsedSec < 2.85;
      ripple = (elapsedSec - 2.6) / 0.7;
    } else if (elapsedSec >= 3.5 && elapsedSec <= 4.3) {
      clicking = elapsedSec < 3.75;
      ripple = (elapsedSec - 3.5) / 0.8;
    }
  }

  if (elapsedSec >= 2.8) {
    ctx.fillStyle = 'rgba(220, 38, 38, 0.92)';
    ctx.fillRect(phoneX + 20, phoneY + 250, phoneW - 40, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = '500 12px sans-serif';
    ctx.fillText('Click intercepted by .sticky-promo-bar', phoneX + 34, phoneY + 272);
  }

  drawCursor(ctx, cursorX, cursorY, clicking, ripple);
}

function drawCouponStaleFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  elapsedSec: number
) {
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);
  drawBrowserChrome(
    ctx,
    width,
    'localhost:3000/checkout   ·   Viewport: 1280 × 720 (Desktop)',
    elapsedSec
  );

  const cardW = 420;
  const cardH = 260;
  const cardX = (width - cardW) / 2;
  const cardY = 120;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 20px sans-serif';
  ctx.fillText('Checkout Total', cardX + 28, cardY + 46);

  const inputX = cardX + 28;
  const inputY = cardY + 72;
  const inputW = 260;
  const inputH = 42;
  ctx.strokeStyle = elapsedSec > 0.6 && elapsedSec < 2.8 ? '#2563eb' : '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(inputX, inputY, inputW, inputH);

  const fullText = 'SAVE20';
  let typed = '';
  if (elapsedSec > 0.8) {
    const chars = Math.min(fullText.length, Math.floor((elapsedSec - 0.8) / 0.25) + 1);
    typed = fullText.slice(0, chars);
  }
  ctx.fillStyle = typed ? '#0f172a' : '#94a3b8';
  ctx.font = '500 14px monospace';
  ctx.fillText(typed || 'Enter SAVE20', inputX + 12, inputY + 26);

  const btnX = inputX + inputW + 10;
  const btnY = inputY;
  const btnW = 92;
  const btnH = 42;
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(btnX, btnY, btnW, btnH);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 14px sans-serif';
  ctx.fillText('Apply', btnX + 26, btnY + 26);

  ctx.strokeStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(cardX + 28, cardY + 184);
  ctx.lineTo(cardX + cardW - 28, cardY + 184);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = '600 16px sans-serif';
  ctx.fillText('Total', cardX + 28, cardY + 220);
  ctx.fillText('$200.00', cardX + cardW - 98, cardY + 220);

  if (elapsedSec >= 3.8) {
    ctx.fillStyle = '#dc2626';
    ctx.font = '500 13px sans-serif';
    ctx.fillText('No discount applied and no feedback shown', cardX + 28, cardY + 148);
  }

  let cursorX = inputX + 80;
  let cursorY = inputY + 20;
  let clicking = false;
  let ripple = 0;

  if (elapsedSec >= 2.4 && elapsedSec < 3.4) {
    const t = Math.min(1, (elapsedSec - 2.4) / 0.8);
    cursorX = inputX + 80 + t * (btnX + 44 - (inputX + 80));
    cursorY = inputY + 21;
  } else if (elapsedSec >= 3.4) {
    cursorX = btnX + 44;
    cursorY = btnY + 21;
    if (elapsedSec >= 3.5 && elapsedSec <= 4.3) {
      clicking = elapsedSec < 3.75;
      ripple = (elapsedSec - 3.5) / 0.8;
    }
  }

  drawCursor(ctx, cursorX, cursorY, clicking, ripple);
}

function drawSearchRaceFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  elapsedSec: number
) {
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);
  drawBrowserChrome(
    ctx,
    width,
    'localhost:3000/catalog   ·   Viewport: 1280 × 720 (Desktop)',
    elapsedSec
  );

  const cardW = 480;
  const cardH = 320;
  const cardX = (width - cardW) / 2;
  const cardY = 100;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 20px sans-serif';
  ctx.fillText('Catalog Search', cardX + 28, cardY + 46);

  // Search box
  const inputX = cardX + 28;
  const inputY = cardY + 68;
  const inputW = cardW - 56;
  ctx.strokeStyle = '#2563eb';
  ctx.strokeRect(inputX, inputY, inputW, 40);

  const target = 'react';
  let typed = '';
  if (elapsedSec > 0.5) {
    const chars = Math.min(target.length, Math.floor((elapsedSec - 0.5) / 0.3) + 1);
    typed = target.slice(0, chars);
  }
  ctx.fillStyle = '#0f172a';
  ctx.font = '500 14px monospace';
  ctx.fillText(typed || 'Type react...', inputX + 12, inputY + 25);

  // Results list: shows "React Testing Handbook" briefly at 2.2s, then gets overwritten at 3.2s by stale "re" results!
  let items: string[] = [];
  let isStale = false;
  if (elapsedSec >= 2.2 && elapsedSec < 3.2) {
    items = ['React Testing Handbook'];
  } else if (elapsedSec >= 3.2) {
    isStale = true;
    items = [
      'React Testing Handbook',
      'Redux State Patterns',
      'Relay GraphQL Guide',
    ];
  }

  items.forEach((name, idx) => {
    const rowY = cardY + 130 + idx * 44;
    ctx.fillStyle = isStale && idx > 0 ? '#fef2f2' : '#f8fafc';
    ctx.fillRect(inputX, rowY, inputW, 36);
    ctx.strokeStyle = isStale && idx > 0 ? '#fca5a5' : '#e2e8f0';
    ctx.strokeRect(inputX, rowY, inputW, 36);
    ctx.fillStyle = '#0f172a';
    ctx.font = '500 13px sans-serif';
    ctx.fillText(name, inputX + 12, rowY + 23);
  });

  if (isStale) {
    ctx.fillStyle = '#dc2626';
    ctx.font = '600 12px sans-serif';
    ctx.fillText(
      'Stale "re" response overwrote "react" search results at 0:03',
      inputX,
      cardY + 292
    );
  }

  drawCursor(ctx, inputX + 160, inputY + 22, false, 0);
}

function drawModalBackdropFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  elapsedSec: number
) {
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);
  drawBrowserChrome(
    ctx,
    width,
    'localhost:3000/settings   ·   Viewport: 1280 × 720 (Desktop)',
    elapsedSec
  );

  // Base settings page
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 20px sans-serif';
  ctx.fillText('Workspace Settings', 180, 120);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(180, 148, 168, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 13px sans-serif';
  ctx.fillText('Manage API Tokens', 200, 172);

  const modalOpen = elapsedSec >= 1.4;
  let cursorX = 260;
  let cursorY = 168;
  let clicking = false;
  let ripple = 0;

  if (elapsedSec < 1.2) {
    const t = elapsedSec / 1.2;
    cursorX = 120 + t * 140;
    cursorY = 120 + t * 48;
  } else if (elapsedSec >= 1.2 && elapsedSec < 1.6) {
    clicking = elapsedSec < 1.4;
    ripple = (elapsedSec - 1.2) / 0.4;
  } else if (elapsedSec >= 1.6 && elapsedSec < 2.8) {
    const t = (elapsedSec - 1.6) / 1.2;
    cursorX = 260 + t * (520 - 260);
    cursorY = 168 + t * (338 - 168);
  } else {
    cursorX = 520;
    cursorY = 338;
    if (elapsedSec >= 3.0 && elapsedSec <= 3.7) {
      clicking = elapsedSec < 3.25;
      ripple = (elapsedSec - 3.0) / 0.7;
    } else if (elapsedSec >= 3.9 && elapsedSec <= 4.6) {
      clicking = elapsedSec < 4.15;
      ripple = (elapsedSec - 3.9) / 0.7;
    }
  }

  if (modalOpen) {
    // Modal card drawn FIRST (z-40)
    const cardW = 380;
    const cardH = 190;
    const cardX = (width - cardW) / 2;
    const cardY = 180;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cardX, cardY, cardW, cardH);

    ctx.fillStyle = '#0f172a';
    ctx.font = '700 17px sans-serif';
    ctx.fillText('API Access Tokens', cardX + 24, cardY + 42);
    ctx.fillStyle = '#475569';
    ctx.font = '400 13px sans-serif';
    ctx.fillText('Tokens grant read-only access to CI artifacts.', cardX + 24, cardY + 74);

    // Close button
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(cardX + cardW - 96, cardY + cardH - 54, 72, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 13px sans-serif';
    ctx.fillText('Close', cardX + cardW - 76, cardY + cardH - 32);

    // Backdrop drawn ON TOP of modal card (z-50 > z-40)!
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.fillRect(0, 44, width, height - 44);

    if (elapsedSec >= 3.2) {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(cardX, cardY + cardH + 18, cardW, 34);
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 12px sans-serif';
      ctx.fillText(
        'Close button blocked: .modal-backdrop (z-50) covers .modal-card (z-40)',
        cardX + 12,
        cardY + cardH + 39
      );
    }
  }

  drawCursor(ctx, cursorX, cursorY, clicking, ripple);
}

function drawCartNanFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  elapsedSec: number
) {
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);
  drawBrowserChrome(
    ctx,
    width,
    'localhost:3000/cart   ·   Viewport: 1280 × 720 (Desktop)',
    elapsedSec
  );

  const cardW = 420;
  const cardH = 220;
  const cardX = (width - cardW) / 2;
  const cardY = 130;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 18px sans-serif';
  ctx.fillText('Shopping Cart', cardX + 28, cardY + 42);

  ctx.font = '600 14px sans-serif';
  ctx.fillText('Pro Desk Mat', cardX + 28, cardY + 92);
  ctx.fillStyle = '#64748b';
  ctx.font = '400 12px sans-serif';
  ctx.fillText('$45.00 each', cardX + 28, cardY + 112);

  // Quantity box
  const inputX = cardX + cardW - 108;
  const inputY = cardY + 76;
  ctx.strokeStyle = elapsedSec > 1.2 ? '#2563eb' : '#cbd5e1';
  ctx.strokeRect(inputX, inputY, 80, 36);

  const cleared = elapsedSec >= 2.6;
  ctx.fillStyle = '#0f172a';
  ctx.font = '500 14px monospace';
  if (!cleared) {
    ctx.fillText('2', inputX + 54, inputY + 23);
  }

  ctx.strokeStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(cardX + 28, cardY + 146);
  ctx.lineTo(cardX + cardW - 28, cardY + 146);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = '600 16px sans-serif';
  ctx.fillText('Subtotal', cardX + 28, cardY + 184);

  ctx.fillStyle = cleared ? '#dc2626' : '#0f172a';
  ctx.font = '700 16px monospace';
  ctx.fillText(cleared ? '$NaN' : '$90.00', cardX + cardW - 96, cardY + 184);

  if (cleared) {
    ctx.fillStyle = '#dc2626';
    ctx.font = '500 12px sans-serif';
    ctx.fillText(
      'Clearing quantity sets NaN state -> Subtotal renders "$NaN"',
      cardX + 28,
      cardY + 208
    );
  }

  let cursorX = cardX + 180;
  let cursorY = cardY + 100;
  if (elapsedSec < 1.8) {
    const t = elapsedSec / 1.8;
    cursorX = cardX + 180 + t * (inputX + 40 - (cardX + 180));
    cursorY = inputY + 18;
  } else {
    cursorX = inputX + 40;
    cursorY = inputY + 18;
  }
  const clicking = elapsedSec >= 1.8 && elapsedSec <= 2.1;
  const ripple = elapsedSec >= 1.8 && elapsedSec <= 2.5 ? (elapsedSec - 1.8) / 0.7 : 0;

  drawCursor(ctx, cursorX, cursorY, clicking, ripple);
}

export async function generateDemoBugVideo(
  scenario: DemoVideoScenario,
  onProgress?: (pct: number) => void
): Promise<File> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('MediaRecorder is not supported in this browser.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context.');
  }

  const mimeType = pickSupportedMimeType();
  const stream = canvas.captureStream(24);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 1_200_000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      chunks.push(event.data);
    }
  };

  const durationMs = 5200;

  return new Promise<File>((resolve, reject) => {
    recorder.onerror = () => reject(new Error('Failed to record demo video.'));
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType });
      resolve(
        new File([blob], `${scenario}-repro.webm`, { type: 'video/webm' })
      );
    };

    const start = performance.now();
    recorder.start(200);

    const renderLoop = (now: number) => {
      const elapsedMs = now - start;
      const elapsedSec = elapsedMs / 1000;

      switch (scenario) {
        case 'checkout-overlap':
          drawCheckoutOverlapFrame(ctx, canvas.width, canvas.height, elapsedSec);
          break;
        case 'coupon-stale-state':
          drawCouponStaleFrame(ctx, canvas.width, canvas.height, elapsedSec);
          break;
        case 'search-race-condition':
          drawSearchRaceFrame(ctx, canvas.width, canvas.height, elapsedSec);
          break;
        case 'modal-backdrop-trap':
          drawModalBackdropFrame(ctx, canvas.width, canvas.height, elapsedSec);
          break;
        case 'cart-nan-pagination':
          drawCartNanFrame(ctx, canvas.width, canvas.height, elapsedSec);
          break;
      }

      if (onProgress) {
        onProgress(Math.min(100, Math.round((elapsedMs / durationMs) * 100)));
      }

      if (elapsedMs < durationMs) {
        requestAnimationFrame(renderLoop);
      } else {
        recorder.stop();
        stream.getTracks().forEach((track) => track.stop());
      }
    };

    requestAnimationFrame(renderLoop);
  });
}
