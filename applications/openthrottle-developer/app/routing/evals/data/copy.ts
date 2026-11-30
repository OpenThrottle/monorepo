/**
 * @description Single-sourced user-facing copy for the evals routing area. The
 * component renders these and specs import the same constants, so a wording change
 * updates one place and no spec breaks on copy drift. Add new copy here rather than
 * inlining sentence-length literals in components.
 */
import type { GlobalFeatureOnboardingContent } from '@openthrottle/react-router-ui-global';
import { FlaskConicalIcon } from 'lucide-react';

/**
 * @description The task page's Trajectories tab: the list of recorded runs.
 */
export const TASK_TRAJECTORIES_COPY = {
  empty: `No trajectories yet. One appears here once a run iteration on this task finishes.`,
  heading: `Trajectories`,
  open: `Open trajectory`,
  tab: `Trajectories`,
} as const;

/**
 * @description Labels for a trajectory's summary fields, shared by the task-page
 * list and the viewer header.
 */
export const TRAJECTORY_SUMMARY_COPY = {
  cached: `cached`,
  cost: `Cost`,
  duration: `Duration`,
  exitCode: `Exit`,
  incomplete: `Incomplete`,
  input: `in`,
  noModel: `unknown model`,
  noOutcome: `no outcome`,
  output: `out`,
  sourceSessionUpload: `Interactive session`,
  sourceSpawned: `Spawned run`,
  tokens: `Tokens`,
  toolCalls: `Tool calls`,
  truncated: `Truncated`,
  unknown: `—`,
  unpriced: `unpriced`,
} as const;

/**
 * @description The viewer header, run errors and final metrics blocks.
 */
export const TRAJECTORY_VIEWER_COPY = {
  backToPlanGroup: `Back to the plan's trajectories`,
  backToTask: `Back to task`,
  errorsHeading: `Run errors`,
  finalMetricsHeading: `Final metrics`,
  metricCompletion: `Completion tokens`,
  metricCost: `Cost`,
  metricPrompt: `Prompt tokens (incl. cached)`,
  metricSteps: `Steps`,
  pageTitle: `Trajectory`,
  timelineHeading: `Steps`,
  unreadable: `This trajectory's document could not be read as ATIF, so only its summary is shown.`,
} as const;

/**
 * @description The step timeline: step headings, collapsible sections and the
 * batch controls that keep a long trajectory responsive.
 */
export const TRAJECTORY_TIMELINE_COPY = {
  arguments: `Arguments`,
  collapse: `Show less`,
  emptyMessage: `(no message)`,
  emptyResult: `(empty result)`,
  error: `Error`,
  expand: `Show all`,
  handBackSubagent: `Open subagent trajectory`,
  lines: `lines`,
  noResult: `No result recorded for this call.`,
  noSteps: `This trajectory has no steps.`,
  reasoning: `Reasoning`,
  showAllSteps: `Show all steps`,
  showMoreSteps: `Show more steps`,
  sourceAgent: `Agent`,
  sourceSystem: `System`,
  sourceUser: `User`,
  step: `Step`,
  steps: `steps`,
  stepsShown: `shown of`,
  subagent: `Subagent`,
  subagentsHeading: `Subagents`,
  subagentsHint: `Subagents that could not be matched to the tool call that spawned them.`,
  synthesized: `Reconstructed from result`,
  unmatchedResults: `Results without a matching call`,
} as const;

/**
 * @description The label panel: your verdict form and other raters' labels.
 */
export const TRAJECTORY_LABEL_COPY = {
  currentLabel: `Your label`,
  fail: `Fail`,
  failureType: `Failure type`,
  failureTypeHint: `Optional, for example wrong-file or gave-up.`,
  heading: `Label`,
  noOtherLabels: `No other raters have labelled this trajectory.`,
  note: `Note`,
  noteHint: `What went wrong, or what made it pass.`,
  otherLabels: `Other raters`,
  pass: `Pass`,
  remove: `Remove my label`,
  removing: `Removing…`,
  save: `Save label`,
  saving: `Saving…`,
  updated: `Updated`,
  verdict: `Verdict`,
  verdictRequired: `Choose pass or fail.`,
} as const;

/**
 * @description The Trajectories tab on /evals: recorded runs grouped by plan,
 * ready to score.
 */
export const EVAL_TRAJECTORIES_COPY = {
  allRepositories: `All repositories`,
  breadcrumb: `Trajectories`,
  columns: {
    cost: `Cost`,
    duration: `Duration`,
    recorded: `Recorded`,
    source: `Source`,
    trajectory: `Trajectory`,
    verdict: `Your verdict`,
  },
  empty: {
    all: `No trajectories have been recorded yet. They appear here as plans run.`,
    scored: `You have not scored any trajectories yet.`,
    unscored: `Nothing left to score: every trajectory has your verdict.`,
  },
  failCount: `{count} fail`,
  filterLabel: `Show`,
  filters: {
    all: `All`,
    scored: `Scored`,
    unscored: `Unscored`,
  },
  loadMore: `Load more plans`,
  loadingMore: `Loading…`,
  pageDescription: `Recorded agent runs grouped by plan. Score each one pass or fail: those verdicts are the ground truth judges are calibrated against.`,
  passCount: `{count} pass`,
  planLevel: `Plan-level`,
  scoredProgress: `{scored} of {total} scored`,
  startScoring: `Start scoring`,
  toggleGroup: `Show or hide this plan's trajectories`,
  unknownPlan: `Unknown plan`,
  verdicts: {
    fail: `Fail`,
    pass: `Pass`,
    unscored: `Unscored`,
  },
} as const;

/**
 * @description The viewer's score-next card: your progress on this plan and
 * where to go once this trajectory has your label.
 */
export const TRAJECTORY_SCORE_NEXT_COPY = {
  allScored: `Nothing left to score: every trajectory has your verdict.`,
  backToList: `Back to trajectories`,
  heading: `Scoring`,
  nextInPlan: `Next unscored in this plan`,
  nextPlan: `Next plan: {title}`,
  progress: `{scored} of {total} scored in this plan`,
} as const;

/**
 * @description The tab bar shared by the Runs and Trajectories pages.
 */
export const EVALS_TABS_COPY = {
  label: `Evals sections`,
  runs: `Runs`,
  trajectories: `Trajectories`,
} as const;

/**
 * @description The "How it works" onboarding for the evals Runs index: the modal
 * behind the heading's trigger, and the block shown in place of the page body when
 * no repository is registered yet. Conforms to {@link GlobalFeatureOnboardingContent}.
 * The standing line under the heading is `EVAL_RUNS_COPY.pageDescription`.
 */
export const EVAL_RUNS_ONBOARDING = {
  cta: { label: `Add a repository`, to: `/settings/repositories` },
  icon: FlaskConicalIcon,
  internalUsage: `We build eval datasets from recorded plan-run trajectories, score a sample by hand on the Trajectories tab so the judges have human labels to calibrate against, and compare a candidate run against a baseline before changing a prompt, skill or model.`,
  steps: [
    `Register a repository in Settings so its plan runs record trajectories.`,
    `Score trajectories pass or fail on the Trajectories tab — those labels calibrate the judges.`,
    `Pick the repository above to see its datasets and every run of each one.`,
    `Open a run's report, then compare it against another run of the same dataset.`,
  ],
  tagline: `Measure whether a change to a prompt, skill or model actually made agents better — with pass rates, confidence intervals and a significance test instead of a hunch.`,
  title: `Evals`,
  useCases: [
    `Check that a prompt or skill edit did not regress the cases it used to pass.`,
    `Compare two models or effort levels on the same dataset before switching the default.`,
    `See which graders count toward the pass rate and how well each judge agrees with human labels.`,
  ],
  whatItIs: `An eval runs a dataset of cases, drawn from recorded trajectories, k times each under one configuration — driver, model, effort, prompt and skill versions — and grades every attempt. A run's report shows the pass rate, pass^k and cost per success; comparing two runs tells you which cases got better or worse and whether the difference is real.`,
} satisfies GlobalFeatureOnboardingContent;

/**
 * @description The "How it works" onboarding for the evals Trajectories tab: the
 * modal behind the heading's trigger. Conforms to {@link GlobalFeatureOnboardingContent}.
 * The standing line under the heading is `EVAL_TRAJECTORIES_COPY.pageDescription`.
 */
export const EVAL_TRAJECTORIES_ONBOARDING = {
  icon: FlaskConicalIcon,
  internalUsage: `We score a sample of each week's plan runs here so the judges' agreement with human labels stays measured, and lift the instructive failures into eval datasets.`,
  steps: [
    `Run a plan in a registered repository: every run records a trajectory.`,
    `Narrow the list with the repository select and the Unscored / Scored / All filter above.`,
    `Use Start scoring on a plan to open its first unscored trajectory, read the timeline, and record pass or fail.`,
    `Follow "Next unscored in this plan" through the rest of the plan, then on to the next one.`,
  ],
  tagline: `Score what agents actually did, so the eval judges have human verdicts to calibrate against.`,
  title: `Trajectories`,
  useCases: [
    `Build the hand-labelled ground truth an LLM judge is calibrated against.`,
    `Spot failure patterns that recur across the runs of one plan.`,
    `Pick representative trajectories to turn into eval dataset cases.`,
  ],
  whatItIs: `A trajectory is the step-by-step record of one agent run: every prompt, tool call, observation and hand-back. They are recorded as plans run and grouped here by plan; your pass or fail verdict on each one is a human label the judges are measured against.`,
} satisfies GlobalFeatureOnboardingContent;

/**
 * @description The evals Runs index: pick a repository in the toolbar, then its
 * datasets and runs.
 */
export const EVAL_RUNS_COPY = {
  breadcrumb: `Evals`,
  datasetHeading: `Datasets`,
  datasetVersion: `v`,
  emptyDatasets: `This repository has no eval datasets yet. Create one from recorded trajectories.`,
  emptyRuns: `No runs of this dataset yet.`,
  openReport: `Open report`,
  pageDescription: `Eval runs and how they compare. Every number is computed on the server over the trials that count.`,
  pageTitle: `Evals`,
  pickRepository: `Pick a repository to see its datasets and runs.`,
  repositoryLabel: `Repository`,
  repositoryPlaceholder: `Pick a repository`,
  runColumns: {
    config: `Configuration`,
    k: `k`,
    report: `Report`,
    started: `Started`,
    status: `Status`,
  },
  unknownModel: `default model`,
} as const;

/**
 * @description One run's report page: the four headline numbers, the config
 * tuple, the graders and the per-case table.
 */
export const EVAL_REPORT_COPY = {
  breadcrumb: `Report`,
  caseFailed: `Failed`,
  caseNotCounted: `Not counted`,
  casePassed: `Passed`,
  casesColumns: {
    attempts: `Passed / counted`,
    case: `Case`,
    result: `Result`,
    split: `Split`,
  },
  casesHeading: `Cases`,
  compareHeading: `Compare with another run`,
  compareHint: `Open this run as the candidate against a baseline.`,
  compareLink: `Compare against`,
  compareNone: `No other runs of this dataset to compare with.`,
  configHeading: `Configuration`,
  configLabels: {
    authMode: `Auth mode`,
    budget: `Budget`,
    dataset: `Dataset`,
    driver: `Driver`,
    effort: `Effort`,
    finished: `Finished`,
    k: `Attempts per case (k)`,
    model: `Model`,
    promptSha: `Prompt SHA`,
    skillSha: `Skill SHA`,
    started: `Started`,
    status: `Status`,
  },
  excludedHeading: `Left out of the pass rate`,
  excludedReasons: {
    errored: `attempt errored`,
    gradeError: `a counted grader could not decide`,
    noCountedGrade: `no grade that counts`,
    usageLimited: `paused by a usage limit`,
  },
  gradersColumns: {
    calibration: `Calibration`,
    counts: `Counts`,
    grader: `Grader`,
    judge: `Judge model`,
    kappa: `Kappa (95% CI)`,
    kind: `Kind`,
    version: `Version`,
  },
  gradersCountsNo: `Not counted`,
  gradersCountsYes: `Counts`,
  gradersHeading: `Graders`,
  gradersHint: `Code graders and judges calibrated gating or unsupervised count toward the pass rate. Human grades and uncalibrated judges are shown but do not.`,
  headlineDetailCases: `cases counted`,
  headlineHeading: `Headline numbers`,
  notSet: `not set`,
  unlimited: `unlimited`,
} as const;

/**
 * @description The headline stat tiles, shared by the report and the compare
 * page so the same number is named the same way in both.
 */
export const EVAL_STAT_COPY = {
  costPerSuccess: `Cost per success`,
  costPerSuccessHint: `Cost of every counted trial divided by its passes. Not shown when any trial is unpriced.`,
  detectionFloor: `Detection floor`,
  detectionFloorHint: `The smallest change in pass rate this many cases can reliably detect. Smaller differences are noise.`,
  judgeAgreement: `Judge agreement`,
  judgeAgreementHint: `Cohen's kappa of the weakest judge against human labels.`,
  judgeAgreementNone: `no calibrated judge`,
  noValue: `—`,
  passHatK: `pass^k`,
  passHatKHint: `The chance all k attempts pass, averaged over cases.`,
  passRate: `Pass rate`,
  passRateHint: `Passing trials over trials that count, with a bootstrap 95% interval.`,
  pointsSuffix: `points`,
  unpriced: `unpriced`,
} as const;

/**
 * @description The compare page: side-by-side numbers, McNemar in plain words,
 * the comparability warnings and the regressed cases.
 */
export const EVAL_COMPARE_COPY = {
  baseline: `Baseline`,
  breadcrumb: `Compare`,
  candidate: `Candidate`,
  improvedEmpty: `No case got better.`,
  improvedHeading: `Got better`,
  metricColumn: `Number`,
  missingRuns: `Pick a baseline and a candidate run: /evals/compare?base=<runId>&candidate=<runId>.`,
  noShared: `No case has a counted outcome in both runs, so there is nothing to test.`,
  notSignificant: `not significant at this size`,
  pageTitle: `Compare runs`,
  regressedEmpty: `No case got worse.`,
  regressedHeading: `Got worse`,
  regressionColumns: {
    base: `Baseline`,
    candidate: `Candidate`,
    case: `Case`,
    split: `Split`,
  },
  sharedCases: `shared cases`,
  significant: `significant at this size`,
  verdictHeading: `Did it get worse?`,
  warningsHeading: `Not strictly comparable`,
} as const;
