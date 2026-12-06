import assert from "node:assert/strict";
import test from "node:test";
import { wrapMermaidBlocks } from "./mermaid.mjs";

test("wraps mermaid fences and escapes the source", () => {
  const out = wrapMermaidBlocks('before\n\n```mermaid\nflowchart LR\n  A["x"] --> B\n\n  B --> C\n```\n\nafter');
  assert.equal(
    out,
    'before\n\n<div class="mermaid-diagram"><pre class="mermaid-source"><code>flowchart LR&#10;  A[&quot;x&quot;] --&gt; B&#10;&#10;  B --&gt; C</code></pre></div>\n\nafter',
  );
});

test("leaves other fences untouched and handles longer fences", () => {
  const source = "```gdscript\nvar a\n```\n````mermaid\na\n```\nb\n````";
  const out = wrapMermaidBlocks(source);
  assert.ok(out.startsWith("```gdscript\nvar a\n```\n"));
  assert.ok(out.includes("<code>a&#10;```&#10;b</code>"));
});
