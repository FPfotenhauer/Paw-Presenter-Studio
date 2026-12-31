/** Erzeugt eine dokumentweit eindeutige ID mit Präfix, die nicht in `taken` vorkommt. */
export function createId(prefix: string, taken: ReadonlySet<string>): string {
  let n = taken.size + 1;
  let candidate = `${prefix}-${n}`;
  while (taken.has(candidate)) {
    n += 1;
    candidate = `${prefix}-${n}`;
  }
  return candidate;
}
