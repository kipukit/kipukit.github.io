import fs from "node:fs";
import { changedSince, shown, translationScope } from "./lib/translation-scope.mjs";

// Reports whether a pull request changes only landing language files.
//   translation-scope.mjs <base ref>          compares the checkout with a git ref
//   translation-scope.mjs --files <list.json> reads the paths that pull-translations.mjs wrote
const [first, second] = process.argv.slice(2);
if (!first || (first === "--files" && !second)) {
  throw new Error("Usage: translation-scope.mjs <base ref> | --files <changed.json>");
}

let changed;
if (first === "--files") {
  changed = JSON.parse(fs.readFileSync(second, "utf8"));
} else {
  try {
    changed = changedSince(first);
  } catch (error) {
    console.log(`::notice::cannot compare with ${first}: ${String(error.stderr ?? error.message).trim()}`);
    process.exit(0);
  }
}

const scope = translationScope(changed);
const lines = ["## Translation scope", ""];
if (scope.kind === "none") {
  console.log(scope.message);
  lines.push(scope.message);
} else if (scope.kind === "only") {
  console.log(`::notice title=Translation only::${scope.message}`);
  lines.push(`**${scope.message}** Every changed file is a landing language file.`);
} else {
  console.log(`::warning title=Not translation only::${scope.message}`);
  lines.push(`**${scope.message}**`, "");
  for (const file of scope.others) {
    console.log(`  outside: ${shown(file)}`);
    lines.push(`- \`${shown(file).replaceAll("`", "'")}\``);
  }
}
if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join("\n")}\n\n`);
}
