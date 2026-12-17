import fs from "node:fs";
import { languageAreaProblems, shown } from "./lib/translation-scope.mjs";

// Fails when a pull request puts a file of the wrong type in a language
// folder. Reads the paths that pull-translations.mjs wrote.
//   check-language-files.mjs <changed.json>
const list = process.argv[2];
if (!list) throw new Error("Usage: check-language-files.mjs <changed.json>");
const problems = languageAreaProblems(JSON.parse(fs.readFileSync(list, "utf8")));
for (const problem of problems) console.log(`  ${shown(problem)}`);
if (problems.length) {
  console.log(`::error title=Wrong file type in a language folder::${problems.length} file(s) in a language folder are not language files; see the list above.`);
  process.exit(1);
}
console.log("Every file in a language folder is of the expected type.");
