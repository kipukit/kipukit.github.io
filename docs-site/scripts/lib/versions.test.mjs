import assert from "node:assert/strict";
import test from "node:test";
import { pickReleases } from "./versions.mjs";

const final = (...labels) => ({
  releases: labels.map((label) => ({ tag: `v${label}`, label })),
  latest: labels.length ? `v${labels[0]}` : null,
});

test("sorts final versions by number, newest first, and latest is the newest", () => {
  assert.deepEqual(pickReleases(["v0.9.0", "v1.0.0", "v0.10.0", "v0.10.2"]), final("1.0.0", "0.10.2", "0.10.0", "0.9.0"));
});

test("only trials give no versions and no latest", () => {
  assert.deepEqual(pickReleases(["v0.2.0-rc.1", "v0.2.0-rc.2", "v0.3.0-beta", "v0.0.1-test"]), final());
});

test("ignores a trial older than a final version", () => {
  assert.deepEqual(pickReleases(["v0.1.0-rc.1", "v0.2.0"]), final("0.2.0"));
});

test("ignores a trial newer than a final version", () => {
  assert.deepEqual(pickReleases(["v0.2.0", "v0.3.0-rc.1"]), final("0.2.0"));
});

test("ignores a trial of a version that is already final", () => {
  assert.deepEqual(pickReleases(["v0.2.0-rc.1", "v0.2.0", "v0.2.0-rc.2"]), final("0.2.0"));
});

test("ignores tags that are not versions", () => {
  assert.deepEqual(pickReleases(["main", "nightly", "v1", "v1.0", "1.0.0", "v1.0.0.1", "version-1.0.0"]), final());
  assert.deepEqual(pickReleases(["nightly", "v0.2.0"]), final("0.2.0"));
});
