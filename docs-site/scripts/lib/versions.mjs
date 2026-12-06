const TAG = /^v(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/;

function compareIdentifiers(a, b) {
  const numeric = /^\d+$/;
  if (numeric.test(a) && numeric.test(b)) return Number(a) - Number(b);
  if (numeric.test(a)) return -1;
  if (numeric.test(b)) return 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

function compareTags(a, b) {
  const left = a.match(TAG);
  const right = b.match(TAG);
  for (let index = 1; index <= 3; index += 1) {
    const difference = Number(left[index]) - Number(right[index]);
    if (difference) return difference;
  }
  if (!left[4] && !right[4]) return 0;
  if (!left[4]) return 1;
  if (!right[4]) return -1;
  const leftParts = left[4].split(".");
  const rightParts = right[4].split(".");
  for (let index = 0; index < Math.max(leftParts.length, rightParts.length); index += 1) {
    if (leftParts[index] === undefined) return -1;
    if (rightParts[index] === undefined) return 1;
    const difference = compareIdentifiers(leftParts[index], rightParts[index]);
    if (difference) return difference;
  }
  return 0;
}

/**
 * Picks the release tags (`vX.Y.Z`, optionally with a prerelease suffix) from
 * a list of tag names, newest first, and the tag `latest` points to: the
 * newest stable release, else the newest prerelease, else none.
 *
 * @param {string[]} tags
 * @returns {{ releases: { tag: string, label: string }[], latest: string | null }}
 */
export function pickReleases(tags) {
  const sorted = tags.filter((tag) => TAG.test(tag)).sort((a, b) => compareTags(b, a));
  const releases = sorted.map((tag) => ({ tag, label: tag.slice(1) }));
  const stable = sorted.find((tag) => !tag.match(TAG)[4]);
  return { releases, latest: stable ?? sorted[0] ?? null };
}
