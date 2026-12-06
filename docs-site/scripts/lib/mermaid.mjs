const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "\n": "&#10;" };

function escapeHtml(text) {
  return text.replace(/[&<>"\n]/g, (char) => ESCAPES[char]);
}

/**
 * Replaces fenced `mermaid` code blocks with a single-line HTML container that
 * keeps the diagram source as a plain code block. Expressive Code only frames
 * Markdown fences, so the container is left alone and the browser swaps it for
 * the rendered SVG.
 *
 * @param {string} markdown
 * @returns {string}
 */
export function wrapMermaidBlocks(markdown) {
  const output = [];
  const lines = markdown.split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const open = lines[index].match(/^(\s*)(`{3,}|~{3,})\s*mermaid\s*$/);
    if (!open) {
      output.push(lines[index]);
      continue;
    }
    const [, indent, fence] = open;
    const close = new RegExp(`^\\s*${fence[0]}{${fence.length},}\\s*$`);
    let end = index + 1;
    while (end < lines.length && !close.test(lines[end])) {
      end += 1;
    }
    const source = lines.slice(index + 1, end).map((line) => line.replace(new RegExp(`^ {0,${indent.length}}`), "")).join("\n");
    output.push(`<div class="mermaid-diagram"><pre class="mermaid-source"><code>${escapeHtml(source)}</code></pre></div>`);
    index = end;
  }
  return output.join("\n");
}
