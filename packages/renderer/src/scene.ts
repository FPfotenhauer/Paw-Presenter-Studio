import type { DesignPack, FixedElement, ImageElement, MarkdownElement, Scene, SceneElement, Size, TextElement } from "@pps/model";
import { findTemplate, resolveSceneBackground, resolveTextStyle } from "@pps/design";
import { parseMarkdown, type Block, type Inline } from "./markdown";

export interface RenderContext {
  /** DOM-Dokument, in dem Knoten erzeugt werden (Editor, Player und Tests). */
  doc: Document;
  design: DesignPack;
  size: Size;
  /** Standard-Hintergrund der Präsentation für Szenen ohne eigenen Hintergrund. */
  defaultBackgroundToken?: string | undefined;
  /** Liefert die geprüfte, eingebettete URL eines Assets. */
  resolveAssetUrl(assetId: string): string | undefined;
}

function applyBox(el: HTMLElement, rect: { x: number; y: number; width: number; height: number }, z: number): void {
  el.style.left = `${rect.x}px`;
  el.style.top = `${rect.y}px`;
  el.style.width = `${rect.width}px`;
  el.style.height = `${rect.height}px`;
  el.style.zIndex = String(z);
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

export function renderElement(ctx: RenderContext, el: SceneElement): HTMLElement {
  let node: HTMLElement;
  switch (el.type) {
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
  applyBox(node, el.rect, el.zIndex);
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
