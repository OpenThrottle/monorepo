/**
 * @description Whether a Playwright launch error means the browser binary is not
 * installed ("Executable doesn't exist at ..."), as opposed to a real launch failure.
 * @public
 */
export const isBrowserMissingError = (message: string): boolean => {
  return /Executable doesn't exist/i.test(message);
};
