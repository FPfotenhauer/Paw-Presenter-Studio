/**
 * Reine Zielbestimmung im Scrollabschnitt (S-02): „Weiter“ springt zur nächsten Szene
 * relativ zur tatsächlichen Scrollposition, auch wenn zwischen Szenen angehalten wurde.
 */
const EPS = 2;

export function nextSceneIndex(tops: readonly number[], scrollTop: number): number | undefined {
  const i = tops.findIndex((t) => t > scrollTop + EPS);
  return i === -1 ? undefined : i;
}

export function previousSceneIndex(tops: readonly number[], scrollTop: number): number | undefined {
  for (let i = tops.length - 1; i >= 0; i -= 1) {
    const t = tops[i];
    if (t !== undefined && t < scrollTop - EPS) return i;
  }
  return undefined;
}

/** Index der Szene, die an der oberen Betrachtungslinie liegt. */
export function currentSceneIndex(tops: readonly number[], scrollTop: number, probe: number): number {
  let current = 0;
  for (let i = 0; i < tops.length; i += 1) {
    const t = tops[i];
    if (t !== undefined && t <= scrollTop + probe) current = i;
  }
  return current;
}

/** Fortschritt 0–1 im Scrollbereich. */
export function scrollProgress(scrollTop: number, scrollHeight: number, clientHeight: number): number {
  const max = scrollHeight - clientHeight;
  return max <= 0 ? 1 : Math.min(1, Math.max(0, scrollTop / max));
}
