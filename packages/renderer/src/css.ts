/** Basis-CSS für Szenen. Wird im Editor injiziert und im Export als eigenes <style> eingebettet. */
export const rendererCss = `
.pps-frame{position:relative;overflow:hidden;flex:none}
.pps-frame>.pps-scene{position:absolute;left:0;top:0;transform-origin:0 0}
.pps-scene{position:relative;overflow:hidden;box-sizing:border-box;font-family:system-ui,sans-serif}
.pps-el{position:absolute;box-sizing:border-box;margin:0;padding:0;overflow:hidden;overflow-wrap:anywhere}
.pps-text{white-space:pre-wrap}
.pps-shape{overflow:visible}
.pps-shape>svg{display:block;overflow:visible}
.pps-image{display:block;width:100%;height:100%}
.pps-md>*:first-child{margin-top:0}
.pps-md h2,.pps-md h3,.pps-md h4{margin:0.6em 0 0.3em;line-height:1.2}
.pps-md h2{font-size:1.5em}.pps-md h3{font-size:1.25em}.pps-md h4{font-size:1.1em}
.pps-md p{margin:0.5em 0}
.pps-md ul,.pps-md ol{margin:0.5em 0;padding-left:1.4em}
.pps-md code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:0.9em;background:rgba(0,0,0,.08);padding:0 .2em;border-radius:.15em}
.pps-md pre{margin:0.6em 0;padding:.6em .8em;background:rgba(0,0,0,.08);border-radius:.3em;overflow:hidden}
.pps-md pre code{background:none;padding:0;white-space:pre}
.pps-md a{color:inherit;text-decoration:underline}
.pps-brand{position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none}
.pps-missing{background:repeating-linear-gradient(45deg,#ddd,#ddd 10px,#eee 10px,#eee 20px)}
`;
