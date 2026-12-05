/**
 * @description A file-name stem for a URL path: `/` is `root`, `/evals` is `evals`,
 * `/evals/runs?x=1` is `evals-runs-x-1`. Anything outside `[a-z0-9]` collapses to a
 * single dash, and the stem is capped so a long query cannot overflow a file name.
 * @public
 */
export const screenshotStem = (path: string): string => {
  const stem = path
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');

  return stem.length === 0 ? 'root' : stem;
};

/**
 * @description Screenshot file names for every path, in order: `<stem>.png`, with a
 * numeric suffix (`evals-2.png`) when two paths sanitize to the same stem.
 * @public
 */
export const screenshotFileNames = (
  paths: readonly string[],
): readonly string[] => {
  const used = new Set<string>();

  return paths.map((path) => {
    const stem = screenshotStem(path);
    let candidate = stem;
    let counter = 2;

    while (used.has(candidate)) {
      candidate = `${stem}-${counter}`;
      counter += 1;
    }

    used.add(candidate);

    return `${candidate}.png`;
  });
};
