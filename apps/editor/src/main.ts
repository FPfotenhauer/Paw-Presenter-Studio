import { createApp } from "vue";
import { rendererCss } from "@pps/renderer";
import { playerCss } from "@pps/player";
import App from "./App.vue";
import "./styles.css";
import { initTheme } from "./theme-state";

// Szenen- und Playerstile werden aus denselben Quellen wie im Export bezogen (Q-09).
const style = document.createElement("style");
style.textContent = `${rendererCss}${playerCss}`;
document.head.appendChild(style);

initTheme();
createApp(App).mount("#app");
