const BREAK = /(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z]{2})(?=[A-Z][a-z])|(?<=[^_./[(,][_./[(,]*[_./[(,])(?=[A-Za-z])/;

/**
 * Splits an identifier at the points where a line break reads naturally:
 * camelCase humps, acronym ends and after `_`, `.`, `/`, `[`, `(` and `,`.
 *
 * @param {string} text
 * @returns {string[]}
 */
export function splitAtWordBoundaries(text) {
  return text.split(new RegExp(BREAK.source, "g")).filter((part) => part !== "");
}

/**
 * Turns a text into text nodes separated by `<wbr>` elements, or returns null
 * when it has no break point.
 *
 * @param {string} text
 * @returns {object[] | null}
 */
export function withBreaks(text) {
  const parts = splitAtWordBoundaries(text);
  if (parts.length < 2) {
    return null;
  }
  return parts.flatMap((value, index) => {
    const node = { type: "text", value };
    return index === 0 ? [node] : [{ type: "element", tagName: "wbr", properties: {}, children: [] }, node];
  });
}

/**
 * Sätteri hast plugin that adds `<wbr>` break opportunities inside inline
 * code, so long identifiers in narrow table cells wrap between words
 * (`EventAction` / `Move`) instead of at an arbitrary letter. Copied text is
 * unchanged.
 */
export const codeBreaks = {
  name: "kipukit-code-breaks",
  text(node, ctx) {
    const code = ctx.parent(node);
    if (code?.type !== "element" || code.tagName !== "code") {
      return;
    }
    const outer = ctx.parent(code);
    if (outer?.type === "element" && outer.tagName === "pre") {
      return;
    }
    const nodes = withBreaks(node.value);
    if (nodes) {
      ctx.replaceNode(node, nodes);
    }
  },
};
