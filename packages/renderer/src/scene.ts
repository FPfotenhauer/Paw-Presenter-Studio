import type { Backdrop, DesignPack, FixedElement, ImageElement, MarkdownElement, Scene, SceneElement, ShapeElement, Size, TextElement } from "@pps/model";
import { applyBackdropStyle, findTemplate, resolveColorToken, resolveSceneBackground, resolveTextStyle } from "@pps/design";
import { parseMarkdown, type Block, type Inline } from "./markdown";

export interface RenderContext {
  /** DOM-Dokument, in dem Knoten erzeugt werden (Editor, Player und Tests). */
  doc: Document;
  design: DesignPack;
  size: Size;
  /** Standard-Hintergrund der Präsentation für Szenen ohne eigenen Hintergrund. */
  defaultBackgroundToken?: string | undefined;
  /** Standard-Hintergrundbild der Präsentation für Szenen ohne eigenes. */
  defaultBackdrop?: Backdrop | undefined;
  /** Liefert die geprüfte, eingebettete URL eines Assets. */
  resolveAssetUrl(assetId: string): string | undefined;
}

function applyBox(el: HTMLElement, rect: { x: number; y: number; width: number; height: number }, z: number, rotation?: number): void {
  el.style.left = `${rect.x}px`;
  el.style.top = `${rect.y}px`;
  el.style.width = `${rect.width}px`;
  el.style.height = `${rect.height}px`;
  el.style.zIndex = String(z);
  if (rotation) {
    el.style.transformOrigin = "50% 50%";
    el.style.transform = `rotate(${rotation}deg)`;
  }
}

function applyText(el: HTMLElement, design: DesignPack, style: { textRole: string; colorToken?: string }): string {
  const r = resolveTextStyle(design, style);
  el.style.fontFamily = r.fontFamily;
  el.style.fontSize = `${r.fontSize}px`;
  el.style.color = r.color;
  el.style.fontWeight = String(r.fontWeight);
  el.style.lineHeight = String(r.lineHeight);
  return r.tag;
}

function renderInline(doc: Document, parent: Node, nodes: Inline[]): void {
  for (const n of nodes) {
    switch (n.t) {
      case "text":
        parent.appendChild(doc.createTextNode(n.v));
        break;
      case "code": {
        const e = doc.createElement("code");
        e.textContent = n.v;
        parent.appendChild(e);
        break;
      }
      case "strong":
      case "em": {
        const e = doc.createElement(n.t);
        renderInline(doc, e, n.c);
        parent.appendChild(e);
        break;
      }
      case "link": {
        const a = doc.createElement("a");
        a.setAttribute("href", n.href);
        if (n.href.startsWith("http")) {
          a.setAttribute("target", "_blank");
          a.setAttribute("rel", "noopener noreferrer");
        }
        renderInline(doc, a, n.c);
        parent.appendChild(a);
        break;
      }
    }
  }
}

/** Baut sicheres DOM aus dem Markdown-Syntaxbaum; ausschließlich createElement/Textknoten. */
export function renderMarkdownBlocks(doc: Document, blocks: Block[]): DocumentFragment {
  const frag = doc.createDocumentFragment();
  for (const b of blocks) {
    switch (b.t) {
      case "heading": {
        const h = doc.createElement(`h${b.level + 1}`);
        renderInline(doc, h, b.c);
        frag.appendChild(h);
        break;
      }
      case "p": {
        const p = doc.createElement("p");
        renderInline(doc, p, b.c);
        frag.appendChild(p);
        break;
      }
      case "ul":
      case "ol": {
        const list = doc.createElement(b.t);
        for (const item of b.items) {
          const li = doc.createElement("li");
          renderInline(doc, li, item);
          list.appendChild(li);
        }
        frag.appendChild(list);
        break;
      }
      case "code": {
        const pre = doc.createElement("pre");
        const code = doc.createElement("code");
        code.textContent = b.v;
        pre.appendChild(code);
        frag.appendChild(pre);
        break;
      }
    }
  }
  return frag;
}

function renderText(ctx: RenderContext, el: TextElement): HTMLElement {
  const node = ctx.doc.createElement(resolveTextStyle(ctx.design, el.style).tag);
  applyText(node, ctx.design, el.style);
  node.classList.add("pps-el", "pps-text");
  node.textContent = el.content;
  return node;
}

function renderMarkdown(ctx: RenderContext, el: MarkdownElement): HTMLElement {
  const node = ctx.doc.createElement("div");
  applyText(node, ctx.design, el.style);
  node.classList.add("pps-el", "pps-md");
  node.appendChild(renderMarkdownBlocks(ctx.doc, parseMarkdown(el.source)));
  return node;
}

function renderImage(ctx: RenderContext, assetId: string, alt: string, fit: "contain" | "cover"): HTMLElement {
  const url = ctx.resolveAssetUrl(assetId);
  if (!url) {
    const missing = ctx.doc.createElement("div");
    missing.classList.add("pps-el", "pps-missing");
    missing.setAttribute("role", "img");
    missing.setAttribute("aria-label", alt);
    return missing;
  }
  const img = ctx.doc.createElement("img");
  img.classList.add("pps-el", "pps-image");
  img.setAttribute("src", url);
  img.setAttribute("alt", alt);
  img.setAttribute("draggable", "false");
  img.style.objectFit = fit;
  return img;
}

const SVG_NS = "http://www.w3.org/2000/svg";

/** Formen als SVG aus festen Grundelementen; Farben kommen ausschließlich aus Design-Tokens. */
function renderShape(ctx: RenderContext, el: ShapeElement): HTMLElement {
  const { width: w, height: h } = el.rect;
  const sw = el.strokeWidth;
  const isLine = el.shape === "line" || el.shape === "arrow";
  const fill = el.fillToken !== undefined && !isLine ? resolveColorToken(ctx.design, el.fillToken, "none") : "none";
  const stroke = el.strokeToken !== undefined && sw > 0 ? resolveColorToken(ctx.design, el.strokeToken, "none") : "none";
  const host = ctx.doc.createElement("div");
  host.classList.add("pps-el", "pps-shape");
  host.setAttribute("data-shape", el.shape);
  if (el.alt) {
    host.setAttribute("role", "img");
    host.setAttribute("aria-label", el.alt);
  } else {
    host.setAttribute("aria-hidden", "true");
  }
  const svg = ctx.doc.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  svg.setAttribute("width", "100%");
  svg.setAttribute("height", "100%");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("focusable", "false");
  const paint = (node: Element, f: string, st: string): void => {
    node.setAttribute("fill", f);
    node.setAttribute("stroke", st);
    node.setAttribute("stroke-width", String(st === "none" ? 0 : sw));
    node.setAttribute("stroke-linejoin", "round");
    node.setAttribute("stroke-linecap", "round");
  };
  const n = (name: string, attrs: Record<string, number | string>): Element => {
    const node = ctx.doc.createElementNS(SVG_NS, name);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    return node;
  };
  const half = sw / 2;
  switch (el.shape) {
    case "rectangle":
    case "roundedRectangle": {
      const r = el.shape === "roundedRectangle" ? Math.min(w, h) * 0.12 : 0;
      const node = n("rect", { x: half, y: half, width: Math.max(0, w - sw), height: Math.max(0, h - sw), rx: r, ry: r });
      paint(node, fill, stroke);
      svg.appendChild(node);
      break;
    }
    case "ellipse": {
      const node = n("ellipse", { cx: w / 2, cy: h / 2, rx: Math.max(0, (w - sw) / 2), ry: Math.max(0, (h - sw) / 2) });
      paint(node, fill, stroke);
      svg.appendChild(node);
      break;
    }
    case "triangle": {
      const node = n("polygon", { points: `${w / 2},${half} ${w - half},${h - half} ${half},${h - half}` });
      paint(node, fill, stroke);
      svg.appendChild(node);
      break;
    }
    case "line":
    case "arrow": {
      const head = el.shape === "arrow" ? Math.min(h, Math.max(sw * 4, 24), w) : 0;
      const line = n("line", { x1: half, y1: h / 2, x2: w - half - head * 0.8, y2: h / 2 });
      paint(line, "none", stroke);
      svg.appendChild(line);
      if (head > 0) {
        const tip = n("polygon", { points: `${w - head},${h / 2 - head / 2} ${w},${h / 2} ${w - head},${h / 2 + head / 2}` });
        paint(tip, stroke, "none");
        svg.appendChild(tip);
      }
      break;
    }
  }
  host.appendChild(svg);
  return host;
}

export function renderElement(ctx: RenderContext, el: SceneElement): HTMLElement {
  let node: HTMLElement;
  switch (el.type) {
    case "shape":
      node = renderShape(ctx, el);
      break;
    case "text":
      node = renderText(ctx, el);
      break;
    case "markdown":
      node = renderMarkdown(ctx, el);
      break;
    case "image": {
      const img: ImageElement = el;
      node = renderImage(ctx, img.assetId, img.decorative ? "" : img.alt, img.fit);
      break;
    }
  }
  applyBox(node, el.rect, el.zIndex, el.rotation);
  node.setAttribute("data-element-id", el.id);
  return node;
}

function renderFixed(ctx: RenderContext, f: FixedElement): HTMLElement {
  let node: HTMLElement;
  if (f.type === "image") {
    node = renderImage(ctx, f.assetId, f.alt, "contain");
  } else {
    node = renderText(ctx, {
      id: f.id,
      type: "text",
      rect: f.rect,
      zIndex: 0,
      content: f.content,
      style: { textRole: f.textRole },
    });
  }
  applyBox(node, f.rect, 0);
  node.setAttribute("data-fixed-id", f.id);
  return node;
}

/**
 * Gemeinsamer Szenenrenderer für Editor, Vorschau, Folien, Scroll und Board (ADR-003).
 * Alle Koordinaten bleiben logisch; die Skalierung übernimmt der umgebende Rahmen.
 */
export function renderScene(ctx: RenderContext, scene: Scene): HTMLElement {
  const root = ctx.doc.createElement("div");
  root.classList.add("pps-scene");
  root.setAttribute("role", "group");
  root.setAttribute("aria-label", scene.title);
  root.setAttribute("data-scene-id", scene.id);
  root.style.width = `${ctx.size.width}px`;
  root.style.height = `${ctx.size.height}px`;
  root.style.backgroundColor = resolveSceneBackground(ctx.design, scene, ctx.defaultBackgroundToken);
  applyBackdropStyle(root.style, ctx.design, scene.backdrop ?? ctx.defaultBackdrop);

  // DOM-Reihenfolge = zugängliche Lesereihenfolge; Ebenen laufen getrennt über z-index.
  const byId = new Map(scene.elements.map((e) => [e.id, e]));
  const ordered: SceneElement[] = [];
  for (const id of scene.readingOrder) {
    const e = byId.get(id);
    if (e) {
      ordered.push(e);
      byId.delete(id);
    }
  }
  ordered.push(...byId.values());
  for (const e of ordered) root.appendChild(renderElement(ctx, e));

  // Feste Markenebene: eigener Layer über dem Inhalt, nicht löschbar und nicht verdeckbar (CD-04).
  const template = findTemplate(ctx.design, scene.layoutRef);
  if (template && template.fixedElements.length > 0) {
    const brand = ctx.doc.createElement("div");
    brand.classList.add("pps-brand");
    brand.setAttribute("data-layer", "brand");
    for (const f of template.fixedElements) brand.appendChild(renderFixed(ctx, f));
    root.appendChild(brand);
  }
  return root;
}

export interface SceneFrame {
  el: HTMLElement;
  scene: HTMLElement;
  setScale(scale: number): void;
}

/** Rahmen, der eine logisch dimensionierte Szene per CSS-Transform skaliert. */
export function createSceneFrame(doc: Document, scene: HTMLElement, size: Size, scale = 1): SceneFrame {
  const el = doc.createElement("div");
  el.classList.add("pps-frame");
  el.appendChild(scene);
  const setScale = (s: number): void => {
    el.style.width = `${size.width * s}px`;
    el.style.height = `${size.height * s}px`;
    scene.style.transform = `scale(${s})`;
  };
  setScale(scale);
  return { el, scene, setScale };
}
