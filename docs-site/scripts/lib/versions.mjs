const RELEASE = /^v(\d+)\.(\d+)\.(\d+)$/;

function compareTags(a, b) {
  const left = a.match(RELEASE);
  const right = b.match(RELEASE);
  for (let index = 1; index <= 3; index += 1) {
    const difference = Number(left[index]) - Number(right[index]);
    if (difference) return difference;
  }
  return 0;
}

/**
 * Picks the final release tags (`vX.Y.Z`) from a list of tag names, newest
 * first, and the tag `latest` points to: the newest one, else none. Any other
 * tag is ignored, including trial versions such as `v1.0.0-rc.1`.
 *
 * @param {string[]} tags
 * @returns {{ releases: { tag: string, label: string }[], latest: string | null }}
 */
export function pickReleases(tags) {
  const sorted = tags.filter((tag) => RELEASE.test(tag)).sort((a, b) => compareTags(b, a));
  const releases = sorted.map((tag) => ({ tag, label: tag.slice(1) }));
  return { releases, latest: sorted[0] ?? null };
}
