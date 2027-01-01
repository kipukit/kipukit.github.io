export function around(text, placeholder) {
  const [before, after = ""] = text.split(`{${placeholder}}`);
  return { before, after };
}
