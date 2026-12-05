import { describe, expect, it } from 'vitest';

import {
  WORKER_PROMPT_UI_NO_BROWSER_REASON,
  WORKER_PROMPT_UI_PLAYWRIGHT_ONLY,
} from '../../data/worker-prompt.ts';
import type { UiServerAvailability } from '../../types/ui-verification.ts';
import type { BuildWorkerPromptInput } from '../worker-prompt.ts';
import {
  buildWorkerPrompt,
  parseRequirements,
  tailForRetry,
} from '../worker-prompt.ts';
import { makeTask } from './loop-fakes.ts';

const NO_TOOLS_NO_UI = {
  mcpServerNames: [],
  uiVerification: { kind: 'none' },
} satisfies Pick<BuildWorkerPromptInput, 'mcpServerNames' | 'uiVerification'>;

const UI_LINES = [
  'ui: /evals shows the EvalsToolbar',
  'UI: /evals?repo=x keeps the filter',
];

const uiTask = makeTask('1', {
  requirements: ['Plain criterion', ...UI_LINES],
});

const AVAILABLE = {
  baseUrl: 'http://localhost:6123',
  evidenceDir: '/wt/.ot-loop/evidence/1',
  evidenceRelativeDir: '.ot-loop/evidence/1',
  kind: 'available',
  storageStatePath: '.ot-loop/ui/storage-state.json',
  verifyCommand: 'pnpm run ui:verify --',
} satisfies UiServerAvailability;

const sectionOf = (prompt: string, heading: string): string => {
  const start = prompt.indexOf(`\n${heading}\n`) + 1;

  if (start === 0) {
    return '';
  }

  const rest = prompt.slice(start + heading.length);
  const end = rest.search(/\n# /);

  return end === -1 ? rest : rest.slice(0, end);
};

describe('buildWorkerPrompt', () => {
  describe('first attempt', () => {
    const task = makeTask('1', {
      description: `Verbatim description\nwith two lines.`,
      requirements: ['First criterion', 'Second criterion'],
    });
    const prompt = buildWorkerPrompt({
      ...NO_TOOLS_NO_UI,
      guidance: [],
      previousFailure: undefined,
      task,
    });

    it('carries the title and verbatim description', () => {
      expect(prompt).toContain(
        `# Task\nTask 1\n\nVerbatim description\nwith two lines.`,
      );
    });

    it('lists the acceptance criteria', () => {
      expect(prompt).toContain(`- First criterion\n- Second criterion`);
    });

    it('omits guidance and failure sections', () => {
      expect(prompt).not.toContain('# Operator guidance');
      expect(prompt).not.toContain('# Previous attempt');
    });

    it('states the hard rules and result file instructions', () => {
      expect(prompt).toContain('do NOT commit');
      expect(prompt).toContain('.ot-loop/result.json');
      expect(prompt).toContain('"version": 1');
    });

    it('has no slash command or MCP instruction', () => {
      expect(prompt).not.toMatch(/^\//m);
      expect(prompt.toLowerCase()).not.toContain('mcp');
    });
  });

  describe('without requirements', () => {
    it('omits the acceptance criteria section', () => {
      const prompt = buildWorkerPrompt({
        ...NO_TOOLS_NO_UI,
        guidance: [],
        previousFailure: undefined,
        task: makeTask('1'),
      });

      expect(prompt).not.toContain('# Acceptance criteria');
    });
  });

  describe('with guidance', () => {
    it('includes the bodies oldest first', () => {
      const prompt = buildWorkerPrompt({
        ...NO_TOOLS_NO_UI,
        guidance: ['first note', 'second note'],
        previousFailure: undefined,
        task: makeTask('1'),
      });

      expect(prompt).toContain(
        '# Operator guidance\nfirst note\n\nsecond note',
      );
    });
  });

  describe('retry', () => {
    it('adds the validation failure tail', () => {
      const prompt = buildWorkerPrompt({
        ...NO_TOOLS_NO_UI,
        guidance: [],
        previousFailure: {
          command: 'pnpm nx run x:lint',
          exitCode: 2,
          kind: 'validation',
          tail: `\u001b[31mred\u001b[0m\nline two`,
        },
        task: makeTask('1'),
      });

      expect(prompt).toContain('# Previous attempt failed validation');
      expect(prompt).toContain('Command: pnpm nx run x:lint');
      expect(prompt).toContain('Exit code: 2');
      expect(prompt).toContain('Last 2 lines of output:\nred\nline two');
    });

    it('adds commit and worker failures', () => {
      const commit = buildWorkerPrompt({
        ...NO_TOOLS_NO_UI,
        guidance: [],
        previousFailure: { kind: 'commit', output: 'hook said no' },
        task: makeTask('1'),
      });
      const worker = buildWorkerPrompt({
        ...NO_TOOLS_NO_UI,
        guidance: [],
        previousFailure: { kind: 'worker', message: 'result file was missing' },
        task: makeTask('1'),
      });

      expect(commit).toContain('hook said no');
      expect(worker).toContain('result file was missing');
    });
  });
});

describe('buildWorkerPrompt tools section', () => {
  it('is omitted without servers and never names a tool', () => {
    const prompt = buildWorkerPrompt({
      ...NO_TOOLS_NO_UI,
      guidance: [],
      previousFailure: undefined,
      task: makeTask('1'),
    });

    expect(prompt).not.toContain('# Tools available in this run');
    expect(prompt).not.toContain('playwright');
    expect(prompt).not.toMatch(/^# Verifying UI changes$/m);
  });

  it('lists exactly the resolved servers as optional and pre-approved', () => {
    const prompt = buildWorkerPrompt({
      ...NO_TOOLS_NO_UI,
      guidance: [],
      mcpServerNames: ['openthrottle-mcp', 'docs'],
      previousFailure: undefined,
      task: makeTask('1'),
    });
    const tools = sectionOf(prompt, '# Tools available in this run');

    expect(tools).toContain('pre-approved');
    expect(tools).toContain('optional');
    expect(tools).toContain('the shell is always available');
    expect(tools).toContain('- openthrottle-mcp\n- docs');
    expect(prompt).not.toMatch(/^# Verifying UI changes$/m);
  });
});

describe('buildWorkerPrompt UI verification section', () => {
  describe('available with the playwright tool', () => {
    const prompt = buildWorkerPrompt({
      guidance: [],
      mcpServerNames: ['playwright'],
      previousFailure: undefined,
      task: uiTask,
      uiVerification: AVAILABLE,
    });
    const section = sectionOf(prompt, '# Verifying UI changes');

    it('lists the ui lines verbatim', () => {
      expect(section).toContain(`- ${UI_LINES[0]}\n- ${UI_LINES[1]}`);
      expect(section).not.toContain('Plain criterion');
    });

    it('says the server is running and signed in, and forbids managing it', () => {
      expect(section).toContain('ALREADY running at http://localhost:6123');
      expect(section).toContain('.ot-loop/ui/storage-state.json');
      expect(section).toContain('Do not start, stop or restart a server');
      expect(section).toContain('Do not sign in');
    });

    it('prefers the playwright tool over the CLI', () => {
      expect(section).toContain('Use the playwright tool');
      expect(section).not.toContain('pnpm run ui:verify');
    });

    it('names the evidence dir and the verification field', () => {
      expect(section).toContain('under .ot-loop/evidence/1/');
      expect(section).not.toContain('/wt/');
      expect(section).toContain('"verification"');
      expect(section).toContain('"failed"');
    });

    it('sits after the tools section and before the repository rules', () => {
      expect(prompt.indexOf('# Tools available in this run')).toBeLessThan(
        prompt.indexOf('\n# Verifying UI changes\n'),
      );
      expect(prompt.indexOf('\n# Verifying UI changes\n')).toBeLessThan(
        prompt.indexOf('# Repository rules'),
      );
    });
  });

  describe('available without the playwright tool', () => {
    const prompt = buildWorkerPrompt({
      guidance: [],
      mcpServerNames: ['openthrottle-mcp'],
      previousFailure: undefined,
      task: uiTask,
      uiVerification: AVAILABLE,
    });
    const section = sectionOf(prompt, '# Verifying UI changes');

    it('falls back to ui:verify with a concrete example and never names playwright as a tool', () => {
      expect(section).toContain('pnpm run ui:verify -- --path');
      expect(section).toContain(
        'pnpm run ui:verify -- --path /evals --expect-testid evals-toolbar',
      );
      expect(section).toContain('OT_LOOP_UI_BASE_URL');
      expect(section).toContain('--allow-redirect');
      expect(section).not.toContain('Use the playwright tool');
    });
  });

  describe('available with no verify command configured', () => {
    const noCommand = { ...AVAILABLE, verifyCommand: undefined };

    it('names only the playwright tool, and says so', () => {
      const prompt = buildWorkerPrompt({
        ...NO_TOOLS_NO_UI,
        guidance: [],
        mcpServerNames: ['playwright'],
        previousFailure: undefined,
        task: uiTask,
        uiVerification: noCommand,
      });
      const section = sectionOf(prompt, '# Verifying UI changes');

      expect(section).toContain('Use the playwright tool');
      expect(section).toContain(WORKER_PROMPT_UI_PLAYWRIGHT_ONLY);
      expect(section).not.toContain('--path');
    });

    it('is unavailable (never a made-up command) when no browser tool resolved either', () => {
      const prompt = buildWorkerPrompt({
        ...NO_TOOLS_NO_UI,
        guidance: [],
        previousFailure: undefined,
        task: uiTask,
        uiVerification: noCommand,
      });
      const section = sectionOf(prompt, '# Verifying UI changes');

      expect(section).toContain(WORKER_PROMPT_UI_NO_BROWSER_REASON);
      expect(section).toContain('"status": "unavailable"');
      expect(section).not.toContain('--path');
    });
  });

  describe('available with a custom verify command', () => {
    it('uses the configured command in the fallback', () => {
      const prompt = buildWorkerPrompt({
        ...NO_TOOLS_NO_UI,
        guidance: [],
        previousFailure: undefined,
        task: uiTask,
        uiVerification: { ...AVAILABLE, verifyCommand: 'npx check-ui' },
      });
      const section = sectionOf(prompt, '# Verifying UI changes');

      expect(section).toContain('`npx check-ui --path <path>');
      expect(section).toContain('`npx check-ui --path /evals --expect-testid');
      expect(section).not.toContain('pnpm');
    });
  });

  describe('available without a storage state', () => {
    it('says no sign-in is needed', () => {
      const prompt = buildWorkerPrompt({
        ...NO_TOOLS_NO_UI,
        guidance: [],
        previousFailure: undefined,
        task: uiTask,
        uiVerification: { ...AVAILABLE, storageStatePath: undefined },
      });

      expect(prompt).toContain('The app needs no sign-in');
    });
  });

  describe('unavailable', () => {
    const prompt = buildWorkerPrompt({
      ...NO_TOOLS_NO_UI,
      guidance: [],
      previousFailure: undefined,
      task: uiTask,
      uiVerification: {
        kind: 'unavailable',
        reason: 'the server did not boot',
      },
    });
    const section = sectionOf(prompt, '# Verifying UI changes');

    it('lists the lines and the reason', () => {
      expect(section).toContain(`- ${UI_LINES[0]}`);
      expect(section).toContain('the server did not boot');
    });

    it('tells the worker to finish and report unavailable, never blocked', () => {
      expect(section).toContain('Finish the code work normally');
      expect(section).toContain(
        '{ "kind": "ui", "status": "unavailable", "reason": "the server did not boot", "evidence": [] }',
      );
      expect(section).toContain('Never write status "blocked"');
      expect(section).toContain('discards your uncommitted changes');
    });
  });

  describe('a task without ui lines', () => {
    it('gets no section even when a server is available', () => {
      const prompt = buildWorkerPrompt({
        guidance: [],
        mcpServerNames: ['playwright'],
        previousFailure: undefined,
        task: makeTask('1', { requirements: ['Plain criterion'] }),
        uiVerification: AVAILABLE,
      });

      expect(prompt).not.toMatch(/^# Verifying UI changes$/m);
    });
  });

  describe('result instructions', () => {
    it('document the optional verification field with its limits', () => {
      const prompt = buildWorkerPrompt({
        ...NO_TOOLS_NO_UI,
        guidance: [],
        previousFailure: undefined,
        task: makeTask('1'),
      });

      expect(prompt).toContain('- verification: include it ONLY when');
      expect(prompt).toContain('1 to 2000 characters');
      expect(prompt).toContain('at most 20 relative paths under');
    });
  });

  describe('retry after a failed UI verification', () => {
    it('adds the reason and evidence', () => {
      const prompt = buildWorkerPrompt({
        ...NO_TOOLS_NO_UI,
        guidance: [],
        previousFailure: {
          evidence: ['.ot-loop/evidence/1/evals.png'],
          kind: 'ui-verification',
          reason: 'the toolbar was not rendered',
        },
        task: uiTask,
        uiVerification: AVAILABLE,
      });

      expect(prompt).toContain('# Previous attempt failed UI verification');
      expect(prompt).toContain('Reason: the toolbar was not rendered');
      expect(prompt).toContain('- .ot-loop/evidence/1/evals.png');
    });
  });
});

describe('parseRequirements', () => {
  it('reads a JSON array of strings', () => {
    expect(parseRequirements('["a","b"]')).toEqual(['a', 'b']);
  });

  it('drops non-strings and blanks', () => {
    expect(parseRequirements('["a",1,"  "]')).toEqual(['a']);
  });

  it('yields nothing for anything else', () => {
    expect(parseRequirements(undefined)).toEqual([]);
    expect(parseRequirements('{"a":1}')).toEqual([]);
    expect(parseRequirements('not json')).toEqual([]);
    expect(parseRequirements(['a'])).toEqual([]);
  });
});

describe('tailForRetry', () => {
  it('strips ANSI codes', () => {
    expect(tailForRetry(`\u001b[1;31mboom\u001b[0m`)).toBe('boom');
  });

  it('keeps the last 200 lines', () => {
    const output = Array.from({ length: 300 }, (_, i) => `l${i}`).join('\n');
    const lines = tailForRetry(output).split('\n');

    expect(lines).toHaveLength(200);
    expect(lines[0]).toBe('l100');
    expect(lines.at(-1)).toBe('l299');
  });

  it('caps at 16 KB keeping the end', () => {
    const tail = tailForRetry(`${'x'.repeat(40_000)}END`);

    expect(Buffer.byteLength(tail)).toBeLessThanOrEqual(16 * 1024);
    expect(tail.endsWith('END')).toBe(true);
  });
});
