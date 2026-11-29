/**
 * Shared defaults for local model discovery. Kept in one place so the host
 * resolver, prober, and the top-level {@link discoverModels} agree.
 */

/** @description Default host probed when no override is supplied. */
export const DEFAULT_HOST = `localhost`;

/**
 * @description Docker bridge alias. A Dockerized server reaches a host-side Ollama/LM Studio
 * through this name, so it is always merged into the host set.
 */
export const DOCKER_INTERNAL_HOST = `host.docker.internal`;

/** @description Deterministic host preference used when de-duplicating endpoints. */
export const HOST_PREFERENCE: readonly string[] = [
  `localhost`,
  `127.0.0.1`,
  DOCKER_INTERNAL_HOST,
];

/**
 * @description Default ports probed: the common OpenAI-compatible server range (`8000-8020`),
 * LM Studio (`1234`), and Ollama (`11434`/`11435`).
 */
export const DEFAULT_PORTS: readonly number[] = [
  ...Array.from({ length: 21 }, (_unused, index) => 8000 + index),
  1234,
  11434,
  11435,
];

/** @description Env var holding an explicit `host[:port]` list (comma/space separated). */
export const LLM_HOSTS_ENV = `LLM_HOSTS`;

/** @description Env var holding an explicit port list (comma/space separated). */
export const LLM_PORTS_ENV = `LLM_PORTS`;

/** @description Provider base-URL env vars whose host+port are merged into the scan set. */
export const PROVIDER_URL_ENVS: readonly string[] = [
  `OLLAMA_BASE_URL`,
  `OLLAMA_URL`,
  `LM_STUDIO_URL`,
];

/** @description Default max in-flight probes. */
export const DEFAULT_MAX_CONCURRENCY = 50;

/** @description Default `/v1/models` probe timeout, in milliseconds. */
export const DEFAULT_PROBE_TIMEOUT_MS = 3000;

/** @description Default provider-fingerprint probe timeout, in milliseconds. */
export const DEFAULT_FINGERPRINT_TIMEOUT_MS = 1500;
