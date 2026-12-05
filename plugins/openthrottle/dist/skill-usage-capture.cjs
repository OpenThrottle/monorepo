#!/usr/bin/env node

/**
 * -------- GENERATED — DO NOT EDIT ------------------------------------
 * Source: packages/agentic-hooks/src/scripts/claude-capture.ts
 * Regenerate: pnpm nx run @openthrottle/agentic-hooks:bundle-hooks
 * Authoring lives in @openthrottle/agentic-hooks; this file is a bundle.
 * ----------------------------------------------------------------------
 */

"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// packages/agentic-hooks/src/scripts/claude-capture.ts
var import_node_fs8 = __toESM(require("node:fs"), 1);
var import_node_path11 = __toESM(require("node:path"), 1);

// packages/agentic-hooks/src/data/jsonl.ts
var import_node_fs2 = __toESM(require("node:fs"), 1);
var import_node_path2 = __toESM(require("node:path"), 1);

// packages/agentic-hooks/src/config/env.ts
var import_node_child_process = require("node:child_process");
var import_node_fs = __toESM(require("node:fs"), 1);
var import_node_os = __toESM(require("node:os"), 1);
var import_node_path = __toESM(require("node:path"), 1);

// packages/nodejs-utils/src/utils/errors.ts
var toErrorMessage = (error) => {
  return error instanceof Error ? error.message : String(error);
};

// packages/nodejs-utils/src/utils/guards.ts
var isRecord = (value) => {
  return typeof value === "object" && value !== null && !Array.isArray(value);
};

// packages/agentic-hooks/src/utils/logging.ts
var logHookError = (message, err) => {
  try {
    const detail = err instanceof Error ? err.message : err != null ? String(err) : "";
    process.stderr.write(
      `[skill-usage-capture] ${message}${detail ? `: ${detail}` : ""}
`
    );
  } catch {
  }
};

// packages/agentic-hooks/src/utils/normalizeRemoteUrl.ts
var normalizeRemoteUrl = (raw) => {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return null;
  }
  let url = trimmed.replace(/^git@([^:/]+):/, "https://$1/").replace(/^ssh:\/\/(?:[^@/]+@)?/, "https://").replace(/^http:\/\//, "https://").replace(/^https:\/\/[^@/]+@/, "https://");
  if (!/^https:\/\/[^/]+\/.+/.test(url)) {
    return null;
  }
  url = url.replace(/\.git$/, "");
  let urlEnd = url.length;
  while (urlEnd > 0 && url.charAt(urlEnd - 1) === "/") {
    urlEnd -= 1;
  }
  url = url.slice(0, urlEnd);
  const withoutScheme = url.slice("https://".length);
  const slashIndex = withoutScheme.indexOf("/");
  if (slashIndex === -1) {
    return null;
  }
  const host = withoutScheme.slice(0, slashIndex).toLowerCase();
  const path12 = withoutScheme.slice(slashIndex);
  return `https://${host}${path12}`;
};

// packages/agentic-hooks/src/config/env.ts
var userConfigDir = () => {
  return import_node_path.default.join(import_node_os.default.homedir(), ".openthrottle");
};
var OT_MARKER_REL = import_node_path.default.join(
  "applications",
  "openthrottle-server",
  "package.json"
);
var OT_MARKER_NAME = "openthrottle-server";
var checkoutCache = /* @__PURE__ */ new Map();
var GIT_PROBE_TIMEOUT_MS = 5e3;
var GIT_CONFIG_KEY_UNSET_STATUS = 1;
var isOpenThrottleCheckout = (repoRoot) => {
  if (!repoRoot) {
    return false;
  }
  const cached = checkoutCache.get(repoRoot);
  if (cached !== void 0) {
    return cached;
  }
  let match = false;
  try {
    const markerPath = import_node_path.default.join(repoRoot, OT_MARKER_REL);
    if (import_node_fs.default.existsSync(markerPath)) {
      const parsed = JSON.parse(import_node_fs.default.readFileSync(markerPath, "utf8"));
      match = typeof parsed === "object" && parsed !== null && "name" in parsed && parsed.name === OT_MARKER_NAME;
    }
  } catch {
    match = false;
  }
  checkoutCache.set(repoRoot, match);
  return match;
};
var resolveGitBranch = (repoRoot) => {
  try {
    return (0, import_node_child_process.execFileSync)("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
      cwd: repoRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: GIT_PROBE_TIMEOUT_MS
    }).trim();
  } catch {
    return "";
  }
};
var repoIdentityCache = /* @__PURE__ */ new Map();
var resolveRepoIdentity = (repoRoot) => {
  const cached = repoIdentityCache.get(repoRoot);
  if (cached !== void 0) {
    return cached;
  }
  let identity = null;
  try {
    const remote = (0, import_node_child_process.execFileSync)(
      "git",
      ["config", "--get", "remote.origin.url"],
      {
        cwd: repoRoot,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        timeout: GIT_PROBE_TIMEOUT_MS
      }
    );
    identity = normalizeRemoteUrl(remote);
  } catch (err) {
    const isKeyUnset = isRecord(err) && err.status === GIT_CONFIG_KEY_UNSET_STATUS;
    if (!isKeyUnset) {
      return null;
    }
  }
  repoIdentityCache.set(repoRoot, identity);
  return identity;
};
var resolveReportableCwd = (repoRoot, cwd) => {
  if (!isOpenThrottleCheckout(repoRoot)) {
    return null;
  }
  return cwd || null;
};
var parseEnvLine = (line) => {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) {
    return null;
  }
  const eq = trimmed.indexOf("=");
  if (eq <= 0) {
    return null;
  }
  const key = trimmed.slice(0, eq).trim();
  if (!key) {
    return null;
  }
  let value = trimmed.slice(eq + 1).trim();
  if (value.startsWith('"') && value.endsWith('"') || value.startsWith("'") && value.endsWith("'")) {
    value = value.slice(1, -1);
  }
  return { key, value };
};
var readEnvFile = (envPath) => {
  const out = {};
  try {
    if (!import_node_fs.default.existsSync(envPath)) {
      return out;
    }
    const text = import_node_fs.default.readFileSync(envPath, "utf8");
    for (const line of text.split("\n")) {
      const assignment = parseEnvLine(line);
      if (assignment) {
        out[assignment.key] = assignment.value;
      }
    }
  } catch (err) {
    logHookError("readEnvFile failed", err);
  }
  return out;
};
var readRepoEnvFile = (repoRoot) => {
  return isOpenThrottleCheckout(repoRoot) ? readEnvFile(import_node_path.default.join(repoRoot, ".env")) : {};
};
var readUserEnvFile = () => {
  return readEnvFile(import_node_path.default.join(userConfigDir(), ".env"));
};
var GRAPHQL_ENDPOINT_ENV_KEYS = [
  "OPENTHROTTLE_GRAPHQL_URL",
  "OPENTHROTTLE_WORKER_GRAPHQL_URL",
  "OPENTHROTTLE_SERVER_APP_URL"
];
var AUTH_TOKEN_ENV_KEYS = [
  "OPENTHROTTLE_MCP_AUTH_TOKEN",
  "OPENTHROTTLE_WORKER_GRAPHQL_AUTH_TOKEN"
];
var envLayers = (repoRoot, options) => {
  const excludeProcessEnv = options?.includeProcessEnv === false;
  const processLayer = excludeProcessEnv ? [] : [{ blankIsTerminal: true, values: process.env }];
  return [
    {
      blankIsTerminal: false,
      values: repoRoot ? readRepoEnvFile(repoRoot) : {}
    },
    ...processLayer,
    { blankIsTerminal: false, values: readUserEnvFile() }
  ];
};
var isExplicitlyBlank = (layer, keys) => {
  return layer.blankIsTerminal && keys.some((key) => {
    const value = layer.values[key];
    return value !== void 0 && value.trim() === "";
  });
};
var resolveConcern = (repoRoot, options, keys, pick) => {
  for (const layer of envLayers(repoRoot, options)) {
    const answer = pick(layer.values);
    if (answer !== null) {
      return answer;
    }
    if (isExplicitlyBlank(layer, keys)) {
      return null;
    }
  }
  return null;
};
var pickTrimmed = (values, key) => {
  const value = values[key]?.trim();
  return value ? value : null;
};
var LOOPBACK_AUTHORITY = /^([a-z][a-z0-9+.-]*:\/\/(?:[^/?#@]*@)?)localhost(?=[:/?#]|$)/i;
var normalizeLoopbackHost = (url) => {
  return url.replace(LOOPBACK_AUTHORITY, "$1127.0.0.1");
};
var graphqlUrlFromEnvMap = (env) => {
  const explicit = env.OPENTHROTTLE_GRAPHQL_URL?.trim() || env.OPENTHROTTLE_WORKER_GRAPHQL_URL?.trim();
  if (explicit) {
    return normalizeLoopbackHost(explicit.replace(/\/$/, ""));
  }
  const appUrl = env.OPENTHROTTLE_SERVER_APP_URL?.trim()?.replace(/\/$/, "");
  if (appUrl) {
    return normalizeLoopbackHost(`${appUrl}/graphql`);
  }
  return null;
};
var resolveGraphqlUrl = (repoRoot, options) => {
  return resolveConcern(
    repoRoot,
    options,
    GRAPHQL_ENDPOINT_ENV_KEYS,
    graphqlUrlFromEnvMap
  );
};
var resolveAuthToken = (repoRoot, options) => {
  return resolveConcern(repoRoot, options, AUTH_TOKEN_ENV_KEYS, (values) => {
    for (const key of AUTH_TOKEN_ENV_KEYS) {
      const value = pickTrimmed(values, key);
      if (value !== null) {
        return value;
      }
    }
    return null;
  }) ?? "";
};

// packages/agentic-hooks/src/data/jsonl.ts
var TELEMETRY_DIR_BASENAME = "skill-usage";
var EVENTS_JSONL_BASENAME = "events.jsonl";
var STARTS_DIR_BASENAME = "starts";
var resolveTelemetryDir = () => {
  return process.env.OPENTHROTTLE_TELEMETRY_DIR?.trim() || import_node_path2.default.join(userConfigDir(), TELEMETRY_DIR_BASENAME);
};
var appendJsonl = (jsonlPath, event) => {
  import_node_fs2.default.mkdirSync(import_node_path2.default.dirname(jsonlPath), { recursive: true });
  import_node_fs2.default.appendFileSync(jsonlPath, `${JSON.stringify(event)}
`, "utf8");
};
var defaultJsonlPath = () => {
  return import_node_path2.default.join(resolveTelemetryDir(), EVENTS_JSONL_BASENAME);
};
var defaultStartsDir = () => {
  return import_node_path2.default.join(resolveTelemetryDir(), STARTS_DIR_BASENAME);
};
var sanitizeSessionId = (sessionId) => {
  return String(sessionId).replace(/[^A-Za-z0-9._-]/g, "-");
};
var startsFilePathForSession = (startsDir, sessionId) => {
  return import_node_path2.default.join(startsDir, `${sanitizeSessionId(sessionId)}.jsonl`);
};

// packages/agentic-hooks/src/config/isTelemetryDisabled.ts
var TELEMETRY_DISABLED_ENV_KEY = "OPENTHROTTLE_SKILL_USAGE_DISABLED";
var isTruthy = (value) => {
  const normalized = value?.trim().toLowerCase();
  return normalized === "1" || normalized === "true";
};
var isTelemetryDisabled = () => {
  if (isTruthy(process.env[TELEMETRY_DISABLED_ENV_KEY])) {
    return true;
  }
  try {
    return isTruthy(readUserEnvFile()[TELEMETRY_DISABLED_ENV_KEY]);
  } catch {
    return false;
  }
};

// packages/agentic-hooks/src/data/graphql.ts
var PERMANENT_GRAPHQL_CODES = [
  "BAD_REQUEST",
  "BAD_USER_INPUT",
  "GRAPHQL_PARSE_FAILED",
  "GRAPHQL_VALIDATION_FAILED"
];
var SCHEMA_SKEW_MESSAGE_PATTERNS = [
  /Field "[^"]+" is not defined by type "[^"]+"/,
  /Cannot query field "[^"]+" on type "[^"]+"/,
  /Unknown argument "[^"]+" on field "[^"]+"/,
  /Unknown type "[^"]+"/,
  /Value "[^"]+" does not exist in "[^"]+" enum/
];
var isSchemaSkewMessage = (message) => {
  return SCHEMA_SKEW_MESSAGE_PATTERNS.some((pattern) => pattern.test(message));
};
var TRANSIENT_CLIENT_STATUSES = [401, 403, 408, 429];
var isPermanentHttpStatus = (status) => {
  return status >= 400 && status < 500 && !TRANSIENT_CLIENT_STATUSES.includes(status);
};
var readStatusCode = (extensions) => {
  const original = extensions.originalError;
  if (isRecord(original) && typeof original.statusCode === "number") {
    return original.statusCode;
  }
  return null;
};
var readGraphqlErrors = (payload) => {
  if (!isRecord(payload) || !Array.isArray(payload.errors) || !payload.errors.length) {
    return null;
  }
  let permanent = false;
  const messages = [];
  for (const error of payload.errors) {
    if (!isRecord(error)) {
      continue;
    }
    const message = typeof error.message === "string" ? error.message : "";
    messages.push(message);
    if (isSchemaSkewMessage(message)) {
      continue;
    }
    const extensions = isRecord(error.extensions) ? error.extensions : {};
    const code = typeof extensions.code === "string" ? extensions.code : "";
    const status = readStatusCode(extensions);
    if (PERMANENT_GRAPHQL_CODES.includes(code) || status !== null && isPermanentHttpStatus(status)) {
      permanent = true;
    }
  }
  return { message: messages.join("; "), permanent };
};
var readMutationData = (payload, field) => {
  return isRecord(payload) && isRecord(payload.data) ? payload.data[field] : void 0;
};
var transient = (reason) => {
  return {
    ok: false,
    permanent: false,
    reason
  };
};
var UNKNOWN_INPUT_FIELD = /Field "[^"]+" is not defined by type/;
var omitField = (record, field) => {
  return Object.fromEntries(
    Object.entries(record).filter(([key]) => {
      return key !== field;
    })
  );
};
var postMutationOnce = async ({
  authToken,
  fetchImpl,
  graphqlUrl,
  query,
  timeoutMs,
  variables,
  field
}) => {
  if (typeof fetchImpl !== "function") {
    return transient("fetch unavailable");
  }
  if (!graphqlUrl) {
    return transient("missing graphql url");
  }
  const headers = {
    "Content-Type": "application/json"
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  let response;
  try {
    response = await fetchImpl(graphqlUrl, {
      body: JSON.stringify({ query, variables }),
      headers,
      method: "POST",
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      return transient("timeout");
    }
    if (err instanceof Error) {
      return transient(err.message);
    }
    return transient(String(err));
  }
  let payload;
  try {
    payload = await response.json();
  } catch (err) {
    return {
      ok: false,
      permanent: isPermanentHttpStatus(response.status),
      reason: `invalid json (${response.status}): ${toErrorMessage(err)}`
    };
  }
  const errors = readGraphqlErrors(payload);
  if (errors !== null) {
    return { ok: false, permanent: errors.permanent, reason: errors.message };
  }
  if (!response.ok) {
    return {
      ok: false,
      permanent: isPermanentHttpStatus(response.status),
      reason: `http ${response.status}`
    };
  }
  return { data: readMutationData(payload, field), ok: true };
};
var postMutation = async (args) => {
  const posted = await postMutationOnce(args);
  const { legacyVariables } = args;
  if (posted.ok || legacyVariables === void 0 || !UNKNOWN_INPUT_FIELD.test(posted.reason)) {
    return posted;
  }
  return postMutationOnce({ ...args, variables: legacyVariables });
};
var postGraphqlMutation = async (args) => {
  const posted = await postMutation(args);
  if (!posted.ok) {
    return posted;
  }
  const node = posted.data;
  if (isRecord(node) && node.id != null && String(node.id)) {
    return { id: String(node.id), ok: true };
  }
  return transient(`missing ${args.field}.id`);
};

// packages/agentic-hooks/src/utils/privacy.ts
var PRIVACY_LEVELS = Object.freeze({
  FULL: "full",
  NAME_ONLY: "name-only",
  TRUNCATED: "truncated"
});
var DEFAULT_PRIVACY_LEVEL = PRIVACY_LEVELS.TRUNCATED;
var FOREIGN_PRIVACY_LEVEL = PRIVACY_LEVELS.NAME_ONLY;
var TRUNCATED_REPOS_ENV_KEY = `OPENTHROTTLE_TELEMETRY_TRUNCATED_REPOS`;
var readTruncatedRepoOptIns = () => {
  try {
    const raw = readUserEnvFile()[TRUNCATED_REPOS_ENV_KEY] ?? "";
    const repos = [];
    const invalid = [];
    for (const entry of raw.split(",")) {
      const trimmed = entry.trim();
      if (trimmed === "") {
        continue;
      }
      const normalized = normalizeRemoteUrl(trimmed);
      if (normalized === null) {
        invalid.push(trimmed);
      } else if (!repos.includes(normalized)) {
        repos.push(normalized);
      }
    }
    return { invalid, repos };
  } catch {
    return { invalid: [], repos: [] };
  }
};
var isOptedInForeignRepo = (repoRoot) => {
  if (!repoRoot) {
    return false;
  }
  try {
    const identity = resolveRepoIdentity(repoRoot);
    return identity !== null && readTruncatedRepoOptIns().repos.includes(identity);
  } catch {
    return false;
  }
};
var resolvePrivacyLevel = (repoRoot) => {
  if (isOpenThrottleCheckout(repoRoot) || isOptedInForeignRepo(repoRoot)) {
    return DEFAULT_PRIVACY_LEVEL;
  }
  return FOREIGN_PRIVACY_LEVEL;
};
var DEFAULT_ARGS_MAX_LEN = 256;
var SECRET_PATTERNS = [
  /\bBearer\s+[A-Za-z0-9._\-+=/]+/gi,
  /\bsk-[A-Za-z0-9]{8,}/gi,
  /\b(password|passwd|pwd|secret|token|api[_-]?key)\s*[=:]\s*\S+/gi,
  /\bAIza[0-9A-Za-z\-_]{20,}/gi,
  /\bghp_[A-Za-z0-9]{20,}/gi,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/gi
];
var redactSecrets = (value) => {
  let out = value;
  for (const pattern of SECRET_PATTERNS) {
    pattern.lastIndex = 0;
    out = out.replace(pattern, "[REDACTED]");
  }
  return out;
};
var stringifyArgs = (args) => {
  if (args == null) {
    return "";
  }
  if (typeof args === "string") {
    return args;
  }
  try {
    return JSON.stringify(args);
  } catch {
    return String(args);
  }
};
var applyPrivacy = (level, args, options = {}) => {
  const maxLen = options.maxLen ?? DEFAULT_ARGS_MAX_LEN;
  if (level === PRIVACY_LEVELS.NAME_ONLY) {
    return null;
  }
  const asString = stringifyArgs(args);
  const redacted = redactSecrets(asString);
  if (level === PRIVACY_LEVELS.FULL) {
    return redacted;
  }
  if (redacted.length <= maxLen) {
    return redacted;
  }
  return `${redacted.slice(0, maxLen)}…`;
};

// packages/agentic-hooks/src/utils/scope.ts
var import_node_fs5 = __toESM(require("node:fs"), 1);
var import_node_os3 = __toESM(require("node:os"), 1);
var import_node_path5 = __toESM(require("node:path"), 1);

// packages/agentic-hooks/src/utils/checkout-root.ts
var import_node_fs3 = __toESM(require("node:fs"), 1);
var import_node_path3 = __toESM(require("node:path"), 1);
var findGitAncestor = (dir) => {
  if (import_node_fs3.default.existsSync(import_node_path3.default.join(dir, ".git"))) {
    return dir;
  }
  const parent = import_node_path3.default.dirname(dir);
  if (parent === dir) {
    return null;
  }
  return findGitAncestor(parent);
};
var resolveCheckoutRoot = (dir) => {
  if (dir === null || dir === "" || !import_node_path3.default.isAbsolute(dir)) {
    return null;
  }
  try {
    return findGitAncestor(import_node_path3.default.resolve(dir));
  } catch {
    return null;
  }
};
var resolveHookRepoRoot = ({
  payloadCwd,
  projectDir
}) => {
  return resolveCheckoutRoot(projectDir) ?? resolveCheckoutRoot(payloadCwd) ?? projectDir;
};

// packages/agentic-hooks/src/utils/findLedgeredCopy.ts
var import_node_crypto = require("node:crypto");
var import_node_fs4 = __toESM(require("node:fs"), 1);
var import_node_os2 = __toESM(require("node:os"), 1);
var import_node_path4 = __toESM(require("node:path"), 1);
var LEDGER_DIR_ENV = "OPENTHROTTLE_FOREIGN_SKILL_LEDGER_DIR";
var resolveLedgerDir = (env) => {
  const override = env[LEDGER_DIR_ENV]?.trim();
  if (override !== void 0 && override !== "") {
    return override;
  }
  return import_node_path4.default.join(import_node_os2.default.homedir(), ".openthrottle", "foreign-skill-ledgers");
};
var isCopiedLedgerEntry = (value) => {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  return "mode" in value && value.mode === "copy" && "fingerprint" in value && typeof value.fingerprint === "string" && "injectedRelativePath" in value && typeof value.injectedRelativePath === "string" && "name" in value && typeof value.name === "string" && "sourcePath" in value && typeof value.sourcePath === "string";
};
var readCopiedEntries = (ledgerPath) => {
  try {
    const parsed = JSON.parse(import_node_fs4.default.readFileSync(ledgerPath, "utf8"));
    if (typeof parsed !== "object" || parsed === null) {
      return [];
    }
    if (!("entries" in parsed) || !Array.isArray(parsed.entries)) {
      return [];
    }
    return parsed.entries.filter(isCopiedLedgerEntry);
  } catch {
    return [];
  }
};
var skillMdFingerprint = (skillDir) => {
  try {
    return (0, import_node_crypto.createHash)("sha256").update(import_node_fs4.default.readFileSync(import_node_path4.default.join(skillDir, "SKILL.md"), "utf8")).digest("hex");
  } catch {
    return null;
  }
};
var isContainedRelativePath = (relativePath) => {
  if (relativePath === "" || import_node_path4.default.isAbsolute(relativePath)) {
    return false;
  }
  return !relativePath.split(/[\\/]/).includes("..");
};
var findLedgeredCopy = (skillName, repoRoot, env) => {
  const ledgerDir = resolveLedgerDir(env);
  let ledgerFiles;
  try {
    ledgerFiles = import_node_fs4.default.readdirSync(ledgerDir).filter((file) => file.endsWith(".json"));
  } catch {
    return null;
  }
  const candidates = ledgerFiles.flatMap((file) => {
    return readCopiedEntries(import_node_path4.default.join(ledgerDir, file)).filter((entry) => {
      return entry.name === skillName && isContainedRelativePath(entry.injectedRelativePath);
    });
  });
  const match = candidates.find((entry) => {
    const copied = import_node_path4.default.join(repoRoot, entry.injectedRelativePath);
    return skillMdFingerprint(copied) === entry.fingerprint;
  });
  return match ?? null;
};

// packages/agentic-hooks/src/utils/scope.ts
var PERSONAL_SKILLS_DIR_ENV = "OPENTHROTTLE_PERSONAL_SKILLS_DIR";
var SKILL_LINK_DIR = import_node_path5.default.join(".agents", "skills");
var resolvePersonalSkillsRoot = (env) => {
  const override = env[PERSONAL_SKILLS_DIR_ENV]?.trim();
  if (override !== void 0 && override !== "") {
    return override;
  }
  return import_node_path5.default.join(import_node_os3.default.homedir(), ".openthrottle", "skills");
};
var isPathInsideRoot = (root, candidate) => {
  try {
    const realRoot = import_node_fs5.default.realpathSync(root);
    return import_node_fs5.default.realpathSync(candidate).startsWith(`${realRoot}${import_node_path5.default.sep}`);
  } catch {
    return false;
  }
};
var isUnderRoot = (root, candidate) => {
  return import_node_path5.default.resolve(candidate).startsWith(`${import_node_path5.default.resolve(root)}${import_node_path5.default.sep}`);
};
var isPersonalSkill = (skillName, repoRoot, env) => {
  const personalRoot = resolvePersonalSkillsRoot(env);
  return isPathInsideRoot(
    personalRoot,
    import_node_path5.default.join(repoRoot, SKILL_LINK_DIR, skillName)
  );
};
var isInjectedSkill = (skillName, repoRoot) => {
  const target = import_node_fs5.default.realpathSync(
    import_node_path5.default.join(repoRoot, SKILL_LINK_DIR, skillName)
  );
  const sourceRoot = resolveCheckoutRoot(target);
  if (sourceRoot === null) {
    return false;
  }
  const isAuthoredDir = target === import_node_path5.default.join(sourceRoot, "skills", skillName);
  const ownRoot = resolveCheckoutRoot(import_node_fs5.default.realpathSync(repoRoot));
  return isAuthoredDir && sourceRoot !== ownRoot;
};
var detectScope = (skillName, repoRoot, env = process.env) => {
  if (!skillName || skillName.includes(":")) {
    return "third-party";
  }
  const authoredDir = import_node_path5.default.join(repoRoot, "skills", skillName);
  try {
    if (import_node_fs5.default.existsSync(authoredDir) && import_node_fs5.default.statSync(authoredDir).isDirectory()) {
      return "ours";
    }
  } catch {
  }
  try {
    if (isPersonalSkill(skillName, repoRoot, env)) {
      return "personal";
    }
  } catch {
  }
  try {
    if (isInjectedSkill(skillName, repoRoot)) {
      return "injected";
    }
  } catch {
  }
  try {
    const copy = findLedgeredCopy(skillName, repoRoot, env);
    if (copy !== null) {
      return isUnderRoot(resolvePersonalSkillsRoot(env), copy.sourcePath) ? "personal" : "injected";
    }
  } catch {
  }
  return "third-party";
};

// packages/agentic-hooks/src/data/events.ts
var RECORD_SKILL_USAGE_MUTATION = `
mutation RecordSkillUsage($input: RecordSkillUsageInput!) {
  recordSkillUsage(input: $input) {
    id
    skillName
  }
}
`;
var SKILL_USAGE_OUTCOMES = Object.freeze({
  ABANDONED: "abandoned",
  ERROR: "error",
  SESSION_ENDED: "session_ended",
  SUCCESS: "success"
});
var SKILL_USAGE_QUALITY_OUTCOMES = Object.freeze([SKILL_USAGE_OUTCOMES.ERROR, SKILL_USAGE_OUTCOMES.SUCCESS]);
var buildUsageEvent = ({
  normalized,
  repoRoot,
  source,
  privacyLevel,
  timestamp = (/* @__PURE__ */ new Date()).toISOString(),
  gitBranch
}) => {
  if (!normalized || !normalized.skill_name) {
    return null;
  }
  const cwd = resolveReportableCwd(repoRoot, normalized.cwd || repoRoot);
  const scope = detectScope(normalized.skill_name, repoRoot);
  const level = privacyLevel ?? resolvePrivacyLevel(repoRoot);
  const args = applyPrivacy(level, normalized.args);
  const resolvedSource = source ?? normalized.source ?? void 0;
  const event = {
    args,
    cwd,
    git_branch: gitBranch ?? resolveGitBranch(repoRoot),
    invocation_path: normalized.invocation_path ?? null,
    privacy_level: level,
    repo_identity: resolveRepoIdentity(repoRoot),
    scope,
    session_id: normalized.session_id ?? null,
    skill_name: normalized.skill_name,
    timestamp
  };
  if (resolvedSource) {
    event.source = resolvedSource;
  }
  if (normalized.agent_id) {
    event.agent_id = normalized.agent_id;
  }
  if (normalized.agent_type) {
    event.agent_type = normalized.agent_type;
  }
  if (normalized.tool_use_id) {
    event.tool_use_id = normalized.tool_use_id;
  }
  if (normalized.prompt_id) {
    event.prompt_id = normalized.prompt_id;
  }
  if (normalized.hook_event_name) {
    event.hook_event_name = normalized.hook_event_name;
  }
  return event;
};
var toRecordSkillUsageInput = (event) => {
  const input = {
    occurredAt: event.timestamp,
    scope: event.scope,
    skillName: event.skill_name
  };
  if (event.source != null) {
    input.source = event.source;
  }
  if (event.args !== void 0) {
    input.args = event.args;
  }
  if (event.cwd != null) {
    input.cwd = event.cwd;
  }
  if (event.repo_identity != null) {
    input.repoIdentity = event.repo_identity;
  }
  if (event.git_branch != null && event.git_branch !== "") {
    input.gitBranch = event.git_branch;
  }
  if (event.session_id != null) {
    input.sessionId = event.session_id;
  }
  if (event.privacy_level != null) {
    input.privacyLevel = event.privacy_level;
  }
  if (event.invocation_path != null) {
    input.invocationPath = event.invocation_path;
  }
  if (event.hook_event_name != null) {
    input.hookEventName = event.hook_event_name;
  }
  if (event.agent_id != null) {
    input.agentId = event.agent_id;
  }
  if (event.agent_type != null) {
    input.agentType = event.agent_type;
  }
  if (event.tool_use_id != null) {
    input.toolUseId = event.tool_use_id;
  }
  if (event.prompt_id != null) {
    input.promptId = event.prompt_id;
  }
  return input;
};

// packages/agentic-hooks/src/data/heartbeat.ts
var import_node_path7 = __toESM(require("node:path"), 1);

// packages/agentic-hooks/src/utils/warnEndpointUnreachable.ts
var import_node_fs6 = __toESM(require("node:fs"), 1);
var import_node_path6 = __toESM(require("node:path"), 1);
var WARNED_DIR_BASENAME = "warned";
var STALE_SENTINEL_MS = 24 * 60 * 60 * 1e3;
var NO_SESSION_KEY = "no-session";
var pruneStaleSentinels = (dir, now) => {
  for (const name of import_node_fs6.default.readdirSync(dir)) {
    const file = import_node_path6.default.join(dir, name);
    if (now - import_node_fs6.default.statSync(file).mtimeMs > STALE_SENTINEL_MS) {
      import_node_fs6.default.rmSync(file, { force: true });
    }
  }
};
var claimSessionWarning = (sessionId) => {
  try {
    const dir = import_node_path6.default.join(resolveTelemetryDir(), WARNED_DIR_BASENAME);
    import_node_fs6.default.mkdirSync(dir, { recursive: true });
    const key = sanitizeSessionId(sessionId?.trim() || NO_SESSION_KEY);
    try {
      import_node_fs6.default.writeFileSync(import_node_path6.default.join(dir, key), "", { flag: "wx" });
    } catch (err) {
      if (err instanceof Error && "code" in err && err.code === "EEXIST") {
        return true;
      }
      throw err;
    }
    try {
      pruneStaleSentinels(dir, Date.now());
    } catch {
    }
    return false;
  } catch {
    return false;
  }
};
var warnEndpointUnreachable = ({
  message,
  repoRoot,
  sessionId
}) => {
  if (!isOpenThrottleCheckout(repoRoot) && claimSessionWarning(sessionId)) {
    return;
  }
  logHookError(message);
};

// packages/agentic-hooks/src/data/starts.ts
var recordSkillStart = ({
  sessionId,
  skillName,
  toolUseId = null,
  scope = null,
  startedAt = (/* @__PURE__ */ new Date()).toISOString(),
  startsDir
}) => {
  try {
    const sid = typeof sessionId === "string" ? sessionId.trim() : "";
    const name = typeof skillName === "string" ? skillName.trim() : "";
    if (!sid || !name) {
      return { ok: false, reason: "missing session_id or skill_name" };
    }
    const dir = startsDir || defaultStartsDir();
    const filePath = startsFilePathForSession(dir, sid);
    appendJsonl(filePath, {
      scope: scope ?? null,
      session_id: sid,
      skill_name: name,
      started_at: startedAt,
      tool_use_id: toolUseId ?? null
    });
    return { ok: true, path: filePath };
  } catch (err) {
    logHookError("recordSkillStart failed", err);
    return {
      ok: false,
      reason: toErrorMessage(err)
    };
  }
};

// packages/agentic-hooks/src/data/persist.ts
var forLog = (graphqlUrl) => {
  return graphqlUrl.replace(/^([a-z][a-z0-9+.-]*:\/\/)[^/?#]*@/i, "$1***@");
};
var DEFAULT_POST_TIMEOUT_MS = 750;
var DEFAULT_ABANDONED_MS = 6 * 60 * 60 * 1e3;
var postSkillUsageEvent = async ({
  event,
  graphqlUrl,
  authToken = "",
  timeoutMs = DEFAULT_POST_TIMEOUT_MS,
  fetchImpl = globalThis.fetch
}) => {
  const input = toRecordSkillUsageInput(event);
  return postGraphqlMutation({
    authToken,
    fetchImpl,
    field: "recordSkillUsage",
    graphqlUrl,
    // repoIdentity is newer than some servers still receiving these events.
    legacyVariables: { input: omitField(input, "repoIdentity") },
    query: RECORD_SKILL_USAGE_MUTATION,
    timeoutMs,
    variables: { input }
  });
};
var resolveTimeout = (timeoutMs) => {
  return timeoutMs ?? (Number(process.env.OPENTHROTTLE_TELEMETRY_TIMEOUT_MS) || DEFAULT_POST_TIMEOUT_MS);
};
var persistUsageEvent = async ({
  event,
  repoRoot,
  jsonlPath,
  timeoutMs,
  fetchImpl,
  graphqlUrl: graphqlUrlOverride,
  authToken: authTokenOverride
}) => {
  const outPath = jsonlPath || defaultJsonlPath();
  if (process.env.OPENTHROTTLE_TELEMETRY_OFFLINE === "1") {
    try {
      appendJsonl(outPath, event);
    } catch (err) {
      logHookError("jsonl append failed", err);
    }
    return { detail: "OPENTHROTTLE_TELEMETRY_OFFLINE=1", sink: "jsonl" };
  }
  const graphqlUrl = graphqlUrlOverride ?? resolveGraphqlUrl(repoRoot);
  const authToken = authTokenOverride ?? resolveAuthToken(repoRoot);
  if (!graphqlUrl) {
    try {
      appendJsonl(outPath, event);
    } catch (err) {
      logHookError("jsonl append failed", err);
    }
    return { detail: "missing graphql url", sink: "jsonl" };
  }
  try {
    const result = await postSkillUsageEvent({
      authToken,
      event,
      fetchImpl,
      graphqlUrl,
      timeoutMs: resolveTimeout(timeoutMs)
    });
    if (result.ok) {
      return { id: result.id, sink: "server" };
    }
    warnEndpointUnreachable({
      message: `server post failed; falling back to jsonl (${result.reason}) [endpoint ${forLog(graphqlUrl)}]`,
      repoRoot,
      sessionId: event.session_id
    });
    try {
      appendJsonl(outPath, event);
    } catch (err) {
      logHookError("jsonl append failed", err);
    }
    return { detail: result.reason, sink: "jsonl" };
  } catch (err) {
    logHookError("persistUsageEvent failed", err);
    try {
      appendJsonl(outPath, event);
    } catch (appendErr) {
      logHookError("jsonl append failed", appendErr);
    }
    return {
      detail: toErrorMessage(err),
      sink: "jsonl"
    };
  }
};

// packages/agentic-hooks/src/data/heartbeat.ts
var UNKNOWN_MARKETPLACE_INSTALL = Object.freeze({
  installed: null,
  version: null
});
var isPathInside = (parent, child) => {
  const relative = import_node_path7.default.relative(import_node_path7.default.resolve(parent), import_node_path7.default.resolve(child));
  return relative !== "" && !relative.startsWith("..") && !import_node_path7.default.isAbsolute(relative);
};

// packages/agentic-hooks/src/utils/skill-file.ts
var SKILL_READ_INVOCATION_PATH = "skill_read";

// packages/agentic-hooks/src/utils/claude-host.ts
var import_node_fs7 = __toESM(require("node:fs"), 1);
var import_node_os4 = __toESM(require("node:os"), 1);
var import_node_path10 = __toESM(require("node:path"), 1);

// packages/agentic-hooks/src/utils/antigravity-marketplace-install.ts
var import_node_path8 = __toESM(require("node:path"), 1);
var resolveAntigravityPluginsDir = (homeDir) => {
  return import_node_path8.default.join(homeDir, ".gemini", "config", "plugins");
};

// packages/agentic-hooks/src/utils/antigravity-payload.ts
var ANTIGRAVITY_SOURCE = "antigravity";

// packages/agentic-hooks/src/utils/claude-payload.ts
var CLAUDE_SOURCE = "claude-code";
var normalizeClaudePayload = (raw) => {
  if (!isRecord(raw)) {
    return null;
  }
  const payload = raw;
  const hookEvent = typeof payload.hook_event_name === "string" ? payload.hook_event_name : "";
  if (hookEvent === "PreToolUse" || payload.tool_name === "Skill") {
    const toolInput = isRecord(payload.tool_input) ? payload.tool_input : {};
    let skillName = null;
    if (typeof toolInput.skill === "string") {
      skillName = toolInput.skill;
    } else if (typeof toolInput.name === "string") {
      skillName = toolInput.name;
    }
    if (!skillName) {
      return null;
    }
    const normalized = {
      args: toolInput.args ?? "",
      cwd: typeof payload.cwd === "string" ? payload.cwd : null,
      hook_event_name: hookEvent || "PreToolUse",
      invocation_path: "skill_tool",
      session_id: typeof payload.session_id === "string" ? payload.session_id : null,
      skill_name: skillName
    };
    if (typeof payload.agent_id === "string") {
      normalized.agent_id = payload.agent_id;
    }
    if (typeof payload.agent_type === "string") {
      normalized.agent_type = payload.agent_type;
    }
    if (typeof payload.tool_use_id === "string") {
      normalized.tool_use_id = payload.tool_use_id;
    }
    if (typeof payload.prompt_id === "string") {
      normalized.prompt_id = payload.prompt_id;
    }
    return normalized;
  }
  if (hookEvent === "UserPromptExpansion" || payload.expansion_type === "slash_command") {
    const skillName = typeof payload.command_name === "string" ? payload.command_name : null;
    if (!skillName) {
      return null;
    }
    const normalized = {
      args: typeof payload.command_args === "string" ? payload.command_args : "",
      cwd: typeof payload.cwd === "string" ? payload.cwd : null,
      hook_event_name: hookEvent || "UserPromptExpansion",
      invocation_path: "slash",
      session_id: typeof payload.session_id === "string" ? payload.session_id : null,
      skill_name: skillName
    };
    if (typeof payload.prompt_id === "string") {
      normalized.prompt_id = payload.prompt_id;
    }
    return normalized;
  }
  return null;
};

// packages/agentic-hooks/src/utils/codex-marketplace-install.ts
var import_node_path9 = __toESM(require("node:path"), 1);
var resolveCodexHome = (env, homeDir) => {
  const configured = env.CODEX_HOME?.trim();
  return configured ? import_node_path9.default.resolve(configured) : import_node_path9.default.join(homeDir, ".codex");
};
var resolveCodexMarketplaceCacheDir = (codexHome) => {
  return import_node_path9.default.join(codexHome, "plugins", "cache");
};

// packages/agentic-hooks/src/utils/codex-payload.ts
var CODEX_SOURCE = "codex";

// packages/agentic-hooks/src/utils/cursor-payload.ts
var CURSOR_SOURCE = "cursor";
var CURSOR_INVOCATION_PATHS = Object.freeze({
  SKILL_READ: SKILL_READ_INVOCATION_PATH,
  SLASH: "slash"
});

// packages/agentic-hooks/src/utils/claude-host.ts
var scriptIsInside = (dir, scriptPath) => {
  const root = dir?.trim();
  if (!root || !scriptPath) {
    return false;
  }
  return isPathInside(root, scriptPath);
};
var isCursorHost = ({
  env,
  scriptPath
}) => {
  const cursorRoot = env.CURSOR_PLUGIN_ROOT?.trim();
  const claudeRoot = env.CLAUDE_PLUGIN_ROOT?.trim();
  if (!cursorRoot || !claudeRoot) {
    return false;
  }
  return import_node_path10.default.resolve(cursorRoot) === import_node_path10.default.resolve(claudeRoot) && scriptIsInside(cursorRoot, scriptPath);
};
var detectClaudeBundleHost = ({
  env = process.env,
  homeDir = import_node_os4.default.homedir(),
  scriptPath = process.argv[1]
} = {}) => {
  const context = { env, homeDir, scriptPath };
  if (scriptIsInside(resolveAntigravityPluginsDir(homeDir), scriptPath)) {
    return ANTIGRAVITY_SOURCE;
  }
  const codexCache = resolveCodexMarketplaceCacheDir(
    resolveCodexHome(env, homeDir)
  );
  if (scriptIsInside(codexCache, scriptPath)) {
    return CODEX_SOURCE;
  }
  if (isCursorHost(context)) {
    return CURSOR_SOURCE;
  }
  return CLAUDE_SOURCE;
};
var CAPTURE_BUNDLE = "skill-usage-capture";
var runningFromPlugin = (env, scriptPath) => {
  const pluginRoot = env.CLAUDE_PLUGIN_ROOT?.trim();
  if (!pluginRoot || !scriptPath) {
    return false;
  }
  const relative = import_node_path10.default.relative(import_node_path10.default.resolve(pluginRoot), scriptPath);
  return relative !== "" && !relative.startsWith("..");
};
var repoRegistersBundle = (repoRoot, bundle) => {
  try {
    const raw = import_node_fs7.default.readFileSync(
      import_node_path10.default.join(repoRoot, ".claude", "settings.json"),
      "utf8"
    );
    const parsed = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || !("hooks" in parsed)) {
      return false;
    }
    return JSON.stringify(parsed.hooks).includes(bundle);
  } catch {
    return false;
  }
};
var isShadowedByRepoHooks = ({
  bundle = CAPTURE_BUNDLE,
  env = process.env,
  repoRoot,
  scriptPath = process.argv[1]
}) => {
  return runningFromPlugin(env, scriptPath) && repoRegistersBundle(repoRoot, bundle);
};

// packages/agentic-hooks/src/scripts/claude-capture.ts
var main = async () => {
  try {
    if (isTelemetryDisabled()) {
      return;
    }
    if (detectClaudeBundleHost() !== "claude-code") {
      return;
    }
    const projectDir = process.env.CLAUDE_PROJECT_DIR || process.env.OPEN_THROTTLE_REPO_ROOT || process.cwd();
    if (isShadowedByRepoHooks({ repoRoot: projectDir })) {
      return;
    }
    const stdinBuf = import_node_fs8.default.readFileSync(0, "utf8");
    if (!stdinBuf || !stdinBuf.trim()) {
      return;
    }
    let raw;
    try {
      raw = JSON.parse(stdinBuf);
    } catch (err) {
      logHookError("invalid JSON stdin", err);
      return;
    }
    const normalized = normalizeClaudePayload(raw);
    if (!normalized) {
      return;
    }
    const repoRoot = resolveHookRepoRoot({
      payloadCwd: normalized.cwd ?? null,
      projectDir
    });
    const event = buildUsageEvent({
      normalized,
      repoRoot,
      source: CLAUDE_SOURCE
    });
    if (!event) {
      return;
    }
    recordSkillStart({
      scope: event.scope,
      sessionId: event.session_id,
      skillName: event.skill_name,
      startedAt: event.timestamp,
      toolUseId: event.tool_use_id ?? null
    });
    const outPath = defaultJsonlPath();
    await persistUsageEvent({
      event,
      jsonlPath: import_node_path11.default.resolve(outPath),
      repoRoot
    });
  } catch (err) {
    logHookError("capture failed", err);
  }
};
main().finally(() => {
  process.exit(0);
});
