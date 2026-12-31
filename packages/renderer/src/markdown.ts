/**
 * Minimaler, sicherer Markdown-Teilsatz (ADR-007).
 * Gibt einen Syntaxbaum zurück; rohes HTML wird nie interpretiert, sondern bleibt Text.
 * Unterstützt: Überschriften (#–###), Absätze, Listen, Codeblöcke, **fett**, *kursiv*, `code`, [Link](url).
 */

export type Inline =
  | { t: "text"; v: string }
  | { t: "strong"; c: Inline[] }
  | { t: "em"; c: Inline[] }
  | { t: "code"; v: string }
  | { t: "link"; href: string; c: Inline[] };

export type Block =
  | { t: "heading"; level: 1 | 2 | 3; c: Inline[] }
  | { t: "p"; c: Inline[] }
  | { t: "ul"; items: Inline[][] }
  | { t: "ol"; items: Inline[][] }
  | { t: "code"; v: string };

const MAX_INLINE_DEPTH = 4;
const SAFE_URL = /^(?:https?:\/\/[^\s<>"'`\\]+|mailto:[^\s<>"'`\\]+|#[A-Za-z0-9][A-Za-z0-9._-]{0,63})$/i;

/** Erlaubnisbasierte URL-Prüfung: nur http(s), mailto und interne Anker. */
export function sanitizeUrl(url: string): string | undefined {
  const trimmed = url.trim();
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return undefined;
  return SAFE_URL.test(trimmed) ? trimmed : undefined;
}

const ESCAPABLE = "\\`*[]()#-_.!<>{}+";

function pushText(out: Inline[], text: string): void {
  if (!text) return;
  const last = out[out.length - 1];
  if (last && last.t === "text") last.v += text;
  else out.push({ t: "text", v: text });
}

export function parseInline(src: string, depth = 0): Inline[] {
  const out: Inline[] = [];
  let buf = "";
  let i = 0;
  const flush = (): void => {
    pushText(out, buf);
    buf = "";
  };
  while (i < src.length) {
    const ch = src.charAt(i);
    if (ch === "\\" && i + 1 < src.length && ESCAPABLE.includes(src.charAt(i + 1))) {
      buf += src.charAt(i + 1);
      i += 2;
      continue;
    }
    if (ch === "`") {
      const end = src.indexOf("`", i + 1);
      if (end > i + 1) {
        flush();
        out.push({ t: "code", v: src.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    if (ch === "*" && depth < MAX_INLINE_DEPTH) {
      if (src.startsWith("**", i)) {
        const end = src.indexOf("**", i + 2);
        if (end > i + 2) {
          flush();
          out.push({ t: "strong", c: parseInline(src.slice(i + 2, end), depth + 1) });
          i = end + 2;
          continue;
        }
      } else {
        const end = src.indexOf("*", i + 1);
        if (end > i + 1 && src.charAt(i + 1) !== " ") {
          flush();
          out.push({ t: "em", c: parseInline(src.slice(i + 1, end), depth + 1) });
          i = end + 1;
          continue;
        }
      }
    }
    if (ch === "[" && depth < MAX_INLINE_DEPTH) {
      const close = src.indexOf("]", i + 1);
      if (close > i && src.charAt(close + 1) === "(") {
        const paren = src.indexOf(")", close + 2);
        if (paren > close + 1) {
          const href = sanitizeUrl(src.slice(close + 2, paren));
          const label = src.slice(i + 1, close);
          flush();
          if (href) out.push({ t: "link", href, c: parseInline(label, depth + 1) });
          else pushText(out, label); // unzulässige URL: nur der Linktext bleibt, ohne Link
          i = paren + 1;
          continue;
        }
      }
    }
    buf += ch;
    i += 1;
  }
  flush();
  return out;
}

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let para: string[] = [];
  const flushPara = (): void => {
    if (para.length) blocks.push({ t: "p", c: parseInline(para.join(" ")) });
    para = [];
  };
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (line.trimStart().startsWith("```")) {
      flushPara();
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !(lines[i] ?? "").trimStart().startsWith("```")) {
        code.push(lines[i] ?? "");
        i += 1;
      }
      i += 1; // schließende Zeile überspringen (oder Dateiende)
      blocks.push({ t: "code", v: code.join("\n") });
      continue;
    }
    if (line.trim() === "") {
      flushPara();
      i += 1;
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      flushPara();
      const level = (heading[1] ?? "#").length as 1 | 2 | 3;
      blocks.push({ t: "heading", level, c: parseInline((heading[2] ?? "").trim()) });
      i += 1;
      continue;
    }
    const ul = /^\s*[-*]\s+(.*)$/.exec(line);
    const ol = /^\s*\d{1,9}[.)]\s+(.*)$/.exec(line);
    if (ul || ol) {
      flushPara();
      const ordered = Boolean(ol);
      const items: Inline[][] = [];
      while (i < lines.length) {
        const l = lines[i] ?? "";
        const m = ordered ? /^\s*\d{1,9}[.)]\s+(.*)$/.exec(l) : /^\s*[-*]\s+(.*)$/.exec(l);
        if (!m) break;
        items.push(parseInline((m[1] ?? "").trim()));
        i += 1;
      }
      blocks.push(ordered ? { t: "ol", items } : { t: "ul", items });
      continue;
    }
    para.push(line.trim());
    i += 1;
  }
  flushPara();
  return blocks;
}
