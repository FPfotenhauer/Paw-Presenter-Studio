// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { createSampleProject } from "@pps/examples";
import { renderScene } from "@pps/renderer";
import { mountPlayer, type PlayerHandle } from "@pps/player";
import { buildPlayerData } from "./player-data";

let handle: PlayerHandle | undefined;
afterEach(() => {
  handle?.dispose();
  handle = undefined;
  document.body.replaceChildren();
});

function setup(reduced = false) {
  const { document: doc, assets } = createSampleProject();
  const data = buildPlayerData(doc, assets);
  const root = document.createElement("div");
  document.body.appendChild(root);
  handle = mountPlayer(root, data, { reducedMotion: reduced });
  return { doc, data, root };
}

function key(k: string): void {
  document.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
}

describe("Player (X-01, Q-09)", () => {
  it("rendert die Referenzszene identisch zum gemeinsamen Renderer (Editor/Player)", () => {
    const { doc, data, root } = setup();
    const expected = renderScene(
      { doc: document, design: data.document.designSnapshot.pack, size: data.document.size, resolveAssetUrl: (id) => data.assetUrls[id] },
      doc.scenes[0]!,
    ).outerHTML;
    const mounted = root.querySelector<HTMLElement>(".pps-scene[data-scene-id='intro']");
    // Das Layout-Transform stammt vom umgebenden Rahmen und gehört nicht zum Szeneninhalt.
    mounted?.style.removeProperty("transform");
    const short = (html: string | undefined): string | undefined => html?.replace(/base64,[A-Za-z0-9+/=]+/g, "base64,…");
    expect(short(mounted?.outerHTML)).toBe(short(expected));
  });

  it("Tastaturnavigation in Folien, mit kontrolliertem Abschnittswechsel (N-02)", () => {
    const { root } = setup();
    const status = () => root.querySelector("[data-testid='status']")?.textContent ?? "";
    expect(status()).toContain("Folie 1 von 2");
    key("ArrowRight");
    expect(status()).toContain("Folie 2 von 2");
    key("ArrowRight"); // Grenze: nur Hinweis
    expect(status()).toContain("Erneut");
    expect(root.querySelector(".pps-player")?.getAttribute("data-active-mode")).toBe("slides");
    key("ArrowRight"); // bewusste Wiederholung wechselt
    expect(root.querySelector(".pps-player")?.getAttribute("data-active-mode")).toBe("scroll");
    expect(root.querySelectorAll(".pps-station")).toHaveLength(4);
  });

  it("Abschnittsnavigation ist sichtbar und stellt den letzten Zustand wieder her (N-04)", () => {
    const { root } = setup();
    const buttons = [...root.querySelectorAll<HTMLButtonElement>(".pps-sections button")];
    expect(buttons.map((b) => b.textContent)).toEqual(["Einstieg", "Historie", "Architekturboard", "Abschluss"]);
    key("ArrowRight");
    buttons[2]!.click();
    expect(root.querySelector(".pps-board")).not.toBeNull();
    key("PageDown");
    expect(root.querySelector(".pps-board")?.getAttribute("data-path-index")).toBe("1");
    buttons[0]!.click();
    expect(root.querySelector("[data-scene-id='agenda']")).not.toBeNull();
    buttons[2]!.click();
    expect(root.querySelector(".pps-board")?.getAttribute("data-path-index")).toBe("1");
  });

  it("Board: freie Kamera ändert nur den Laufzeitzustand; „Zum Pfad“ kehrt zurück (B-05)", () => {
    const { root, data } = setup();
    const before = JSON.stringify(data);
    handle!.goToSection(2);
    const world = root.querySelector<HTMLElement>(".pps-world")!;
    const start = world.getAttribute("data-camera");
    key("ArrowRight");
    key("+");
    expect(root.querySelector(".pps-board")?.getAttribute("data-nav-mode")).toBe("free");
    expect(world.getAttribute("data-camera")).not.toBe(start);
    key("g");
    expect(root.querySelector(".pps-board")?.getAttribute("data-nav-mode")).toBe("guided");
    expect(world.getAttribute("data-camera")).toBe(start);
    expect(JSON.stringify(data)).toBe(before);
    expect(Object.isFrozen(data.document)).toBe(true);
  });

  it("reduzierte Bewegung: keine Transition auf der Boardkamera (N-05, A-09)", () => {
    const { root } = setup(true);
    handle!.goToSection(2);
    expect(root.querySelector(".pps-player")?.getAttribute("data-reduced-motion")).toBe("true");
    key("PageDown");
    expect(root.querySelector<HTMLElement>(".pps-world")?.style.transition).toBe("none");
  });

  it("Board bietet eine lineare Alternative (Q-08)", () => {
    const { root } = setup();
    handle!.goToSection(2);
    const toggle = [...root.querySelectorAll<HTMLButtonElement>(".pps-board-controls button")].find((b) => b.textContent === "Lineare Ansicht")!;
    toggle.click();
    expect(root.querySelectorAll(".pps-linear .pps-scene")).toHaveLength(3);
  });

  it("Eingabefelder erhalten ihre Tasten vor der Navigation", () => {
    const { root } = setup();
    const input = document.createElement("input");
    document.body.appendChild(input);
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    expect(root.querySelector("[data-testid='status']")?.textContent).toContain("Folie 1 von 2");
  });
});
