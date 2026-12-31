/** Seitenstile; nur für die eigenständige Exportseite, nicht für die Vorschau im Editor. */
export const playerPageCss = `
html,body{margin:0;height:100%}
body{background:#14171a;font-family:system-ui,sans-serif}
#pps-root{height:100%}
`;

/** CSS der Playerhülle (Navigation, Steuerung, Abschnittsansichten); vollständig unter `.pps-player` begrenzt. */
export const playerCss = `
.pps-player,.pps-player *,.pps-player *::before,.pps-player *::after{box-sizing:border-box}
.pps-player{display:flex;flex-direction:column;height:100%;background:#14171a;color:#f2f4f5}
.pps-player :focus-visible{outline:3px solid #ffbf47;outline-offset:2px}
.pps-bar{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem 1rem;padding:.4rem .75rem;background:#1f2429;border-bottom:1px solid #333b42}
.pps-sections{display:flex;flex-wrap:wrap;gap:.25rem;margin:0;padding:0;list-style:none}
.pps-btn{font:inherit;color:inherit;background:#2b3238;border:1px solid #4a545d;border-radius:.35rem;padding:.35rem .7rem;min-height:2.25rem;cursor:pointer}
.pps-btn:hover{background:#38414a}
.pps-btn[aria-current="true"],.pps-btn[aria-pressed="true"]{background:#0e5a3f;border-color:#3fb98a}
.pps-controls{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem;margin-left:auto}
.pps-status{min-width:12rem;font-size:.95rem;color:#d3d9dd}
.pps-stage{position:relative;flex:1;min-height:0;overflow:hidden}
.pps-stage:focus{outline:none}
.pps-slide{display:flex;align-items:center;justify-content:center;height:100%;padding:.5rem}
.pps-scroll{position:relative;height:100%;overflow-y:auto;background:#e9ecee;color:#14171a}
.pps-scroll-strip{position:sticky;top:0;z-index:5;display:flex;flex-wrap:wrap;gap:.35rem;align-items:center;padding:.4rem .75rem;background:#f8f9fa;border-bottom:1px solid #c7ced3}
.pps-scroll-strip .pps-btn{background:#fff;color:#14171a;border-color:#8d99a3}
.pps-scroll-strip .pps-btn[aria-current="true"]{background:#0e5a3f;color:#fff}
.pps-progress{flex:1 1 8rem;min-width:6rem;height:.5rem;background:#cfd6db;border-radius:1rem;overflow:hidden}
.pps-progress>span{display:block;height:100%;background:#0e5a3f;width:0}
.pps-column{margin:0 auto;padding:1.25rem 1rem 3rem;display:flex;flex-direction:column;gap:2rem}
.pps-item{display:flex;flex-direction:column;gap:.5rem}
.pps-station{margin:0;font-size:1.15rem;font-weight:600}
.pps-station small{margin-left:.6rem;font-weight:400;color:#46525b}
.pps-item .pps-frame{box-shadow:0 2px 14px rgba(0,0,0,.25)}
.pps-board{position:relative;width:100%;height:100%;overflow:hidden;background:#cfd6db;touch-action:none;cursor:grab;user-select:none}
.pps-board[data-dragging="true"]{cursor:grabbing}
.pps-world{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform}
.pps-placement{position:absolute;transform-origin:0 0;box-shadow:0 2px 24px rgba(0,0,0,.3)}
.pps-board-controls{position:absolute;left:.75rem;bottom:.75rem;z-index:10;display:flex;flex-wrap:wrap;gap:.35rem;max-width:calc(100% - 1.5rem);cursor:default}
.pps-linear{height:100%;overflow-y:auto;background:#e9ecee;color:#14171a}
.pps-empty{padding:2rem;font-size:1.1rem}
.pps-error{padding:2rem;color:#f2f4f5}
.pps-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@media (prefers-reduced-motion: reduce){.pps-player *{scroll-behavior:auto!important;transition:none!important;animation:none!important}}
.pps-player[data-reduced-motion="true"] *{scroll-behavior:auto!important;transition:none!important;animation:none!important}
`;
