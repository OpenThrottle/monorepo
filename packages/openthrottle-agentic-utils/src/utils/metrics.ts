/**
 * Types for wall-clock duration vs CPU time metrics.
 * Used to determine if jobs are CPU-bound, I/O-bound, or wait-bound.
 */

/**
 * @description Wall-clock and CPU time metrics for a job.
 *
 * - If wallClockMs >> cpuTimeMs (ratio > 2), the job is I/O or wait-bound.
 * - If wallClockMs ≈ cpuTimeMs (ratio ≈ 1), the job is CPU-bound.
 * - Ratio > 5 suggests significant idle time (network, disk, or external waits).
 */
export interface WallClockMetrics {
  /** CPU system time delta in milliseconds (from process.cpuUsage). */
  readonly cpuSystemMs: number;
  /** Total CPU time (user + system) in milliseconds. */
  readonly cpuTimeMs: number;
  /** CPU user time delta in milliseconds (from process.cpuUsage). */
  readonly cpuUserMs: number;
  /** End timestamp (Date.now()) when job completed. */
  readonly endTimestamp: number;
  /**
   * Interpretation hint based on ratio:
   *
   * - 'cpu_bound': ratio <= 1.5
   * - 'mixed': ratio > 1.5 and <= 5
   * - 'io_bound': ratio > 5
   * - 'idle': cpuTimeMs is 0 or negligible
   */
  readonly interpretation: 'cpu_bound' | 'mixed' | 'io_bound' | 'idle';
  /** Start timestamp (Date.now()) when job began. */
  readonly startTimestamp: number;
  /** Wall-clock duration in milliseconds (end - start timestamp). */
  readonly wallClockMs: number;
  /**
   * Ratio of wall-clock to CPU time: wallClockMs / cpuTimeMs.
   *
   * - ~1: CPU-bound (little idle time)
   * - 2-5: I/O or mixed workload
   * - 5: Significant wait time (network, external processes)
   *
   * If cpuTimeMs is 0, ratio is Infinity (pure idle/wait).
   */
  readonly wallClockToCpuRatio: number;
}

/**
 * @description Single sample of child process CPU and memory from a child-process sampler.
 */
export interface ChildProcessSample {
  /** CPU percentage (0–100+) at this sample. */
  readonly cpu: number;
  /** Elapsed wall-clock time (ms) since job start when sample was taken. */
  readonly elapsedMs: number;
  /** Resident set size in MB at this sample. */
  readonly rssMb: number;
  /** Timestamp (Date.now()) when sample was taken. */
  readonly timestamp: number;
}

/**
 * @description Aggregated metrics for a child process over its lifetime.
 */
export interface ChildProcessMetrics {
  /** Average CPU percentage across all samples. */
  readonly avgCpuPercent: number;
  /** Average RSS in MB across all samples. */
  readonly avgRssMb: number;
  /** Peak CPU percentage observed across all samples. */
  readonly peakCpuPercent: number;
  /** Peak RSS in MB observed across all samples. */
  readonly peakRssMb: number;
  /** Process ID of the child that was monitored. */
  readonly pid: number;
  /** Polling interval in ms (e.g. 5000). */
  readonly pollIntervalMs: number;
  /** Number of samples taken. */
  readonly sampleCount: number;
  /** All samples (for debugging or detailed analysis). Optional: may be omitted for smaller payloads. */
  readonly samples?: readonly ChildProcessSample[];
}
