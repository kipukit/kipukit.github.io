import { execFileSync } from "node:child_process";
import { pickReleases } from "./lib/versions.mjs";

const [engine, requiredFile] = process.argv.slice(2);
if (!engine) {
  throw new Error("Usage: list-versions.mjs <engine git checkout> [required file]");
}

function hasFile(tag, file) {
  try {
    execFileSync("git", ["-C", engine, "cat-file", "-e", `${tag}:${file}`], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

const tags = execFileSync("git", ["-C", engine, "tag", "--list", "v*"], { encoding: "utf8" }).split("\n").filter(Boolean);
const { releases, latest } = pickReleases(tags);
const skipped = requiredFile ? releases.filter((release) => !hasFile(release.tag, requiredFile)).map((release) => release.tag) : [];
const buildable = pickReleases(tags.filter((tag) => !skipped.includes(tag)));
console.log(JSON.stringify({ releases: buildable.releases, latest: buildable.latest, skipped, newest: latest }));
