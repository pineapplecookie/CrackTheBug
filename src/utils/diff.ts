export interface DiffLine {
  type: 'context' | 'add' | 'remove';
  oldLineNumber: number | null;
  newLineNumber: number | null;
  text: string;
}

/**
 * Computes a clean line-by-line diff using LCS (Longest Common Subsequence).
 */
export function computeLineDiff(original: string, patched: string): DiffLine[] {
  const a = original.replace(/\r\n/g, '\n').split('\n');
  const b = patched.replace(/\r\n/g, '\n').split('\n');

  const n = a.length;
  const m = b.length;

  // Guard against extremely large files by falling back to simple replacement diff
  if (n * m > 250000) {
    return [
      ...a.map((text, idx) => ({
        type: 'remove' as const,
        oldLineNumber: idx + 1,
        newLineNumber: null,
        text,
      })),
      ...b.map((text, idx) => ({
        type: 'add' as const,
        oldLineNumber: null,
        newLineNumber: idx + 1,
        text,
      })),
    ];
  }

  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let oldLine = 1;
  let newLine = 1;

  while (i < n && j < m) {
    if (a[i] === b[j]) {
      result.push({
        type: 'context',
        oldLineNumber: oldLine++,
        newLineNumber: newLine++,
        text: a[i],
      });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({
        type: 'remove',
        oldLineNumber: oldLine++,
        newLineNumber: null,
        text: a[i],
      });
      i++;
    } else {
      result.push({
        type: 'add',
        oldLineNumber: null,
        newLineNumber: newLine++,
        text: b[j],
      });
      j++;
    }
  }

  while (i < n) {
    result.push({
      type: 'remove',
      oldLineNumber: oldLine++,
      newLineNumber: null,
      text: a[i++],
    });
  }

  while (j < m) {
    result.push({
      type: 'add',
      oldLineNumber: null,
      newLineNumber: newLine++,
      text: b[j++],
    });
  }

  return result;
}

export function parseTimestampToSeconds(timestamp: string): number {
  const cleaned = timestamp.trim();
  const parts = cleaned.split(':').map((part) => Number(part));
  if (parts.some((n) => Number.isNaN(n))) {
    return 0;
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  return parts[0] || 0;
}
