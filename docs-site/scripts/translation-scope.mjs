import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { translationScope } from "./lib/translation-scope.mjs";

const base = process.argv[2];
if (!base) {
  throw new Error("Usage: translation-scope.mjs <base ref>");
}

let changed;
try {
  changed = execFileSync("git", ["diff", "--name-only", `${base}...HEAD`], { encoding: "utf8" }).split("\n").filter(Boolean);
} catch (error) {
  console.log(`::notice::cannot compare with ${base}: ${String(error.stderr ?? error.message).trim()}`);
  process.exit(0);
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
    console.log(`  outside: ${file}`);
    lines.push(`- \`${file}\``);
  }
}
if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join("\n")}\n\n`);
}
