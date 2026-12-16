<!--
A translation of the landing page. The "Languages" section of README.md explains each step.
Title: "feat(landing): add the <language> landing page" or "fix(landing): update the <language> landing page".
The guides are translated in the engine repository: see docs/contributing/translating.md there.
-->

**Language:** <!-- the file name, such as fr for docs-site/landing/i18n/fr.json -->

- [ ] Every changed file is `docs-site/landing/i18n/<lang>.json`.
- [ ] I copied `en.json` and translated every string; the keys, their order and the `{placeholders}` are as in `en.json`.
- [ ] Code, KipuScript commands, flag names and the labels that name editor UI (Map, Layers, Database...) are as in English.
- [ ] No em dashes, and the demo lines (`demo.say...`) have no quotes or line breaks.
- [ ] `npm test` passes in `docs-site/`.
- [ ] I looked at the page at `/<lang>/` in the preview or locally (`docs-site/scripts/build-landing.sh`), on a phone width too.
