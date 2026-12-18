import { defineRouteMiddleware } from "@astrojs/starlight/route-data";
import { getCollection } from "astro:content";

const base = import.meta.env.BASE_URL.replace(/\/?$/, "/");
const docs = await getCollection("docs", ({ data }) => !data.draft);
const realPages = new Set(docs.map(({ id }) => id));

// A fallback page (an English page shown under /<lang>/ because the page has
// no translation yet) is English text: search engines get the English page as
// its canonical URL and are asked not to index the copy.
export const onRequest = defineRouteMiddleware((context) => {
  const route = context.locals.starlightRoute;
  const alternates = route.head.filter(({ tag, attrs }) => tag === "link" && attrs?.rel === "alternate" && attrs.hreflang);
  const realAlternates = alternates.filter(({ attrs }) => {
    if (route.isFallback || typeof attrs?.href !== "string") return false;
    const url = new URL(attrs.href, context.url);
    const id = decodeURIComponent(url.pathname.slice(base.length)).replace(/\/$/, "") || "index";
    return url.origin === context.site?.origin && url.pathname.startsWith(base) && realPages.has(id);
  });
  const hasTranslation = new Set(realAlternates.map(({ attrs }) => attrs?.href)).size > 1;
  route.head = route.head.filter((entry) => !alternates.includes(entry) || (hasTranslation && realAlternates.includes(entry)));
  if (!route.isFallback || !route.locale) return;
  const english = (href: string) => {
    const url = new URL(href);
    const prefix = `${base}${route.locale}/`;
    if (url.pathname.startsWith(prefix)) url.pathname = base + url.pathname.slice(prefix.length);
    return url.href;
  };
  for (const entry of route.head) {
    if (entry.tag === "link" && entry.attrs?.rel === "canonical" && typeof entry.attrs.href === "string") {
      entry.attrs.href = english(entry.attrs.href);
    }
    if (entry.tag === "meta" && entry.attrs?.property === "og:url" && typeof entry.attrs.content === "string") {
      entry.attrs.content = english(entry.attrs.content);
    }
  }
  if (!route.head.some((entry) => entry.tag === "meta" && entry.attrs?.name === "robots")) {
    route.head.push({ tag: "meta", attrs: { name: "robots", content: "noindex" } });
  }
});
