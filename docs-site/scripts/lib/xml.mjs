const ENTITIES = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };

function decode(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, name) => {
    if (name[0] === "#") {
      const code = name[1] === "x" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return String.fromCodePoint(code);
    }
    return ENTITIES[name] ?? match;
  });
}

function parseAttributes(source) {
  const attributes = {};
  for (const match of source.matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)) {
    attributes[match[1]] = decode(match[2]);
  }
  return attributes;
}

/**
 * Parses the XML subset Godot writes for class documentation into a tree of
 * `{ name, attributes, children, text }` nodes. `text` is the concatenated
 * character data directly inside the element.
 */
export function parseXml(source) {
  const root = { name: "#root", attributes: {}, children: [], text: "" };
  const stack = [root];
  const token = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)([\w:.-]+)((?:[^>"]|"[^"]*")*?)(\/?)>|([^<]+)/g;
  for (const match of source.matchAll(token)) {
    const [whole, cdata, closing, name, attributeSource, selfClosing, text] = match;
    const current = stack[stack.length - 1];
    if (cdata !== undefined) {
      current.text += cdata;
    } else if (text !== undefined) {
      current.text += decode(text);
    } else if (name !== undefined) {
      if (closing) {
        stack.pop();
      } else {
        const node = { name, attributes: parseAttributes(attributeSource), children: [], text: "" };
        current.children.push(node);
        if (!selfClosing) {
          stack.push(node);
        }
      }
    } else if (!whole.startsWith("<!--") && !whole.startsWith("<?")) {
      throw new Error(`Unexpected XML token: ${whole.slice(0, 40)}`);
    }
  }
  return root.children[0];
}

export function children(node, name) {
  return node ? node.children.filter((child) => child.name === name) : [];
}

export function child(node, name) {
  return children(node, name)[0];
}
