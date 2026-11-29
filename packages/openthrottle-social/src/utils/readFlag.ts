/**
 * @description The value of `--name value` or `--name=value` in `argv`, or `undefined` when the
 * flag is absent or has no value after it.
 * @public
 */
export const readFlag = (
  argv: readonly string[],
  name: string,
): string | undefined => {
  const index = argv.indexOf(name);
  const inline = argv.find((arg) => arg.startsWith(`${name}=`));

  if (inline !== undefined) {
    return inline.slice(name.length + 1);
  }

  return index === -1 ? undefined : argv[index + 1];
};
