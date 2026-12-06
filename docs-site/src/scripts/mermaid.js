import mermaid from "mermaid";

const PALETTES = {
  dark: {
    background: "#0e2a30",
    primaryColor: "#1a3b42",
    primaryTextColor: "#f5efe3",
    primaryBorderColor: "#2a9ba8",
    secondaryColor: "#123238",
    tertiaryColor: "#123238",
    lineColor: "#8fd3da",
    textColor: "#f5efe3",
    mainBkg: "#1a3b42",
    nodeBorder: "#2a9ba8",
    clusterBkg: "#123238",
    clusterBorder: "#2c5158",
    edgeLabelBackground: "#0e2a30",
    titleColor: "#f5efe3",
    noteBkgColor: "#4a2820",
    noteTextColor: "#f5efe3",
    noteBorderColor: "#ff6b4a",
    actorBkg: "#1a3b42",
    actorBorder: "#2a9ba8",
    actorTextColor: "#f5efe3",
    actorLineColor: "#5b8087",
    signalColor: "#8fd3da",
    signalTextColor: "#f5efe3",
    labelBoxBkgColor: "#1a3b42",
    labelBoxBorderColor: "#2a9ba8",
    labelTextColor: "#f5efe3",
    loopTextColor: "#f5efe3",
    activationBkgColor: "#2c5158",
    activationBorderColor: "#8fd3da",
    sequenceNumberColor: "#0e2a30",
    transitionColor: "#8fd3da",
    transitionLabelColor: "#f5efe3",
    stateLabelColor: "#f5efe3",
    stateBkg: "#1a3b42",
    altBackground: "#123238",
    compositeBackground: "#123238",
    compositeBorder: "#2c5158",
    compositeTitleBackground: "#1a3b42",
    innerEndBackground: "#ff6b4a",
    specialStateColor: "#ff6b4a",
  },
  light: {
    background: "#f5efe3",
    primaryColor: "#e3e1d3",
    primaryTextColor: "#12343a",
    primaryBorderColor: "#2a6f78",
    secondaryColor: "#ede7d8",
    tertiaryColor: "#ede7d8",
    lineColor: "#2a6f78",
    textColor: "#12343a",
    mainBkg: "#e3e1d3",
    nodeBorder: "#2a6f78",
    clusterBkg: "#ede7d8",
    clusterBorder: "#b9cbc9",
    edgeLabelBackground: "#f5efe3",
    titleColor: "#12343a",
    noteBkgColor: "#ffd9cf",
    noteTextColor: "#12343a",
    noteBorderColor: "#b8330d",
    actorBkg: "#e3e1d3",
    actorBorder: "#2a6f78",
    actorTextColor: "#12343a",
    actorLineColor: "#6c9aa0",
    signalColor: "#2a6f78",
    signalTextColor: "#12343a",
    labelBoxBkgColor: "#e3e1d3",
    labelBoxBorderColor: "#2a6f78",
    labelTextColor: "#12343a",
    loopTextColor: "#12343a",
    activationBkgColor: "#b9cbc9",
    activationBorderColor: "#2a6f78",
    sequenceNumberColor: "#f5efe3",
    transitionColor: "#2a6f78",
    transitionLabelColor: "#12343a",
    stateLabelColor: "#12343a",
    stateBkg: "#e3e1d3",
    altBackground: "#ede7d8",
    compositeBackground: "#ede7d8",
    compositeBorder: "#b9cbc9",
    compositeTitleBackground: "#e3e1d3",
    innerEndBackground: "#b8330d",
    specialStateColor: "#b8330d",
  },
};

function currentTheme() {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

const MIN_SCALE = 0.75;

function fit(diagram) {
  const element = diagram.querySelector("svg");
  const box = element?.viewBox?.baseVal;
  if (!box?.width) {
    return;
  }
  element.setAttribute("width", String(box.width));
  element.setAttribute("height", String(box.height));
  element.style.maxWidth = "none";
  if (diagram.clientWidth && box.width > diagram.clientWidth && diagram.clientWidth / box.width >= MIN_SCALE) {
    element.style.maxWidth = "100%";
    element.setAttribute("height", String((box.height * diagram.clientWidth) / box.width));
    element.setAttribute("width", String(diagram.clientWidth));
  }
}

let counter = 0;

async function renderAll(diagrams, theme) {
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    theme: "base",
    layout: "dagre",
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    themeVariables: PALETTES[theme],
    htmlLabels: false,
    markdownAutoWrap: false,
    flowchart: { useMaxWidth: false, defaultRenderer: "dagre-wrapper", wrappingWidth: 400 },
    sequence: { useMaxWidth: false },
    state: { useMaxWidth: false },
  });
  for (const diagram of diagrams) {
    const source = diagram.dataset.source ?? diagram.querySelector("code")?.textContent ?? "";
    diagram.dataset.source = source;
    counter += 1;
    const id = `mermaid-${counter}`;
    try {
      const { svg } = await mermaid.render(id, source);
      diagram.innerHTML = svg;
      fit(diagram);
      diagram.classList.remove("mermaid-failed");
      diagram.classList.add("mermaid-rendered");
    } catch {
      document.getElementById(`d${id}`)?.remove();
      document.getElementById(id)?.remove();
      diagram.classList.add("mermaid-failed");
    }
  }
}

export function startMermaid(diagrams) {
  let theme = currentTheme();
  renderAll(diagrams, theme);
  new MutationObserver(() => {
    const next = currentTheme();
    if (next !== theme) {
      theme = next;
      renderAll(diagrams, theme);
    }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
}
