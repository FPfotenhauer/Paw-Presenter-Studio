import { validatePlayerData } from "@pps/model";
import { t } from "./messages";
import { mountPlayer } from "./player";

/**
 * Einstiegspunkt des eigenständigen Player-Bundles (IIFE). Liest die eingebetteten
 * JSON-Daten als Text – nie als ausführbaren Code – und validiert sie vor dem Start.
 */
function start(): void {
  const root = document.getElementById("pps-root");
  const dataEl = document.getElementById("pps-data");
  if (!root) return;
  const fail = (): void => {
    const box = document.createElement("div");
    box.classList.add("pps-error");
    box.setAttribute("role", "alert");
    const h = document.createElement("h1");
    h.textContent = t("player.errorTitle");
    const p = document.createElement("p");
    p.textContent = t("player.errorDetail");
    box.append(h, p);
    root.replaceChildren(box);
  };
  if (!dataEl?.textContent) return fail();
  let raw: unknown;
  try {
    raw = JSON.parse(dataEl.textContent);
  } catch {
    return fail();
  }
  const result = validatePlayerData(raw);
  if (!result.ok) return fail();
  document.title = result.value.document.title;
  mountPlayer(root, result.value);
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
else start();
