/** @description Where the staged app directory goes; a declared Nx output of `package`. */
export const STAGE_DIR = 'dist/stage';

/** @description Folders of the staged app, relative to {@link STAGE_DIR}. */
export const STAGE_DEVELOPER_DIR = 'developer';
export const STAGE_OUT_DIR = 'out';

/** @description electron-vite bundles copied into the stage, relative to the project root. */
export const OUT_BUNDLE_DIRS = ['main', 'preload', 'renderer'] as const;

/** @description The developer build folders the embedded server needs. */
export const DEVELOPER_BUILD_DIRS = ['client', 'server'] as const;

/**
 * @description Basenames that are never copied into the stage. `.env` files carry local
 * secrets; the rest are repository metadata and placeholders.
 */
export const EXCLUDED_BASENAMES = [
  '.DS_Store',
  '.gitkeep',
  '.npmrc',
  '.yarnrc',
] as const;

/** @description A basename that is exactly `.env` or starts with `.env.` is excluded. */
export const ENV_FILE_PREFIX = '.env';

/** @description Extensions never shipped from a dependency (source maps only bloat it). */
export const EXCLUDED_EXTENSIONS = ['.map'] as const;

/** @description Extensions that mark a native or platform binary, which asar cannot execute. */
export const NATIVE_EXTENSIONS = [
  '.dll',
  '.dylib',
  '.exe',
  '.node',
  '.so',
] as const;

/** @description Script extensions that are not native even when the executable bit is set. */
export const SCRIPT_EXTENSIONS = [
  '.cjs',
  '.js',
  '.json',
  '.md',
  '.mjs',
  '.ts',
] as const;

/**
 * @description Traced paths that belong to the apps themselves, not to a dependency: the
 * stage copies `out/` and the developer `build/` as folders. (Dependency
 * symlinks are handled as links, see `isPackageLinkPath`.)
 */
export const IGNORED_TRACED_PATTERNS = [
  /^applications\/[^/]+\/out\//u,
  /^applications\/[^/]+\/build\//u,
  /^applications\/[^/]+\/package\.json$/u,
] as const;

/**
 * @description Native or executable files the stage is allowed to contain, relative to the
 * stage root; each must also be in `asarUnpack`. The traced closure has none
 * (`@vscode/ripgrep` ships its `rg` binary from a postinstall that does not
 * run here, and the IDE engine falls back without it).
 */
export const EXPECTED_NATIVE_FILES: readonly string[] = [];
