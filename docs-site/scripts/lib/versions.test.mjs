import assert from "node:assert/strict";
import test from "node:test";
import { pickReleases } from "./versions.mjs";

test("sorts releases newest first and prefers stable for latest", () => {
  const { releases, latest } = pickReleases(["v1.0.0-rc.1", "v0.9.0", "v1.0.0", "v0.10.0", "nightly", "v1.0.0-rc.2", "v1.1.0-beta"]);
  assert.deepEqual(
    releases.map((release) => release.label),
    ["1.1.0-beta", "1.0.0", "1.0.0-rc.2", "1.0.0-rc.1", "0.10.0", "0.9.0"],
  );
  assert.equal(latest, "v1.0.0");
});

test("falls back to a prerelease, then to nothing", () => {
  assert.equal(pickReleases(["v0.0.1-test"]).latest, "v0.0.1-test");
  assert.equal(pickReleases(["main"]).latest, null);
});
