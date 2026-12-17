<!--
A translation of the landing page. The "Translating" section of README.md walks through every step on GitHub, in the browser.
Title: "feat(landing): add the <language> landing page" or "fix(landing): update the <language> landing page".
The guides are translated in the engine repository: see "Translating the guides" in its contributing pages.

A translation pull request changes only the files of its own language. If it changes anything else (another language, en.json, a script, a style, a workflow), it is not treated as a translation and is reviewed as any other pull request.
-->

**Language:** <!-- the language and its file, such as French, docs-site/landing/i18n/fr.json -->

- [ ] The only changed file is my language file, `docs-site/landing/i18n/<code>.json` (`fr.json`, `pt_br.json`...). I understand that a pull request touching any other file is reviewed as a normal pull request, not as a translation.
- [ ] I translated only the texts after the colons. The keys before the colons are as in `en.json`, and every `{placeholder}` (such as `{count}`) is still there, braces included.
- [ ] Code, KipuScript commands, flag names and the labels that name editor UI (Map, Layers, Database...) are as in English.
- [ ] No `<` or `>`, no em dashes, and the demo lines (`sayLuck`, `sayTakeMap`, `sayTakeMapOld`, `sayTakeMapNew`) have no quotes or line breaks.
- [ ] The **Translations** check at the bottom of this pull request is green. Its warnings list the strings I left in English, if any.

Optional, if you work on your computer: `npm test` passes in `docs-site/`, and I looked at the page at `/<code>/` built with `docs-site/scripts/build-landing.sh`, on a phone width too.
