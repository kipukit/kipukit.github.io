export const tags = (html, tag) => [...html.matchAll(new RegExp(`<${tag}\\s[^>]*>`, "g"))]
  .map(([element]) => Object.fromEntries([...element.matchAll(/([\w:-]+)="([^"]*)"/g)]
    .map(([, name, value]) => [name, value])));

export const meta = (html, key) => tags(html, "meta")
  .find(({ name, property }) => key === name || key === property)?.content;

export const link = (html, rel) => tags(html, "link").find((entry) => entry.rel === rel)?.href;
