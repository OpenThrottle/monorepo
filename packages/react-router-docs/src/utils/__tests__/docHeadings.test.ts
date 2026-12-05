import { describe, expect, test } from 'vitest';

import { extractDocHeadings } from '../docHeadings';

// Pathological input for CodeQL js/polynomial-redos: the old regex takes about a
// minute on a run this long, well past the suite's test timeout.
const ATTACK_LENGTH = 200_000;

describe('extractDocHeadings', () => {
  test('collects h2/h3 in document order with matching ids', () => {
    const content = [
      '# Page title',
      '',
      '## Getting Started',
      'body',
      '### Prerequisites',
      '## Next steps',
    ].join('\n');

    expect(extractDocHeadings(content)).toEqual([
      { depth: 2, id: 'getting-started', text: 'Getting Started' },
      { depth: 3, id: 'prerequisites', text: 'Prerequisites' },
      { depth: 2, id: 'next-steps', text: 'Next steps' },
    ]);
  });

  test('excludes the h1 page title', () => {
    const headings = extractDocHeadings('# Title\n\n## Section');
    expect(headings.map((h) => h.depth)).toEqual([2]);
  });

  test('ignores headings inside fenced code blocks', () => {
    const content = ['## Real', '', '```md', '## Fake in code', '```'].join(
      '\n',
    );

    expect(extractDocHeadings(content).map((h) => h.text)).toEqual(['Real']);
  });

  test('strips inline Markdown from the label but keeps a plain-text slug', () => {
    const [heading] = extractDocHeadings('## Run `pnpm install`');
    if (heading === undefined) throw new Error('expected a heading');
    expect(heading.text).toBe('Run pnpm install');
    expect(heading.id).toBe('run-pnpm-install');
  });
});

describe('extractDocHeadings edge whitespace', () => {
  test('trims trailing whitespace, including a CRLF carriage return', () => {
    expect(extractDocHeadings('## Install  \r\n###\tUse it\t')).toEqual([
      { depth: 2, id: 'install', text: 'Install' },
      { depth: 3, id: 'use-it', text: 'Use it' },
    ]);
  });

  test('skips a heading with text after a stray carriage return', () => {
    expect(extractDocHeadings('## Install\rmore')).toEqual([]);
  });

  test('requires whitespace after the hashes and a non-blank label', () => {
    expect(extractDocHeadings('##Install\n##   \n#### Deep')).toEqual([]);
  });

  test('unwraps links whose label holds no brackets', () => {
    expect(extractDocHeadings('## See [the guide](/docs/guide)')).toEqual([
      { depth: 2, id: 'see-the-guide', text: 'See the guide' },
    ]);
  });

  test('stays linear on a long whitespace run before a carriage return', () => {
    expect(extractDocHeadings(`## a${' '.repeat(ATTACK_LENGTH)}\rb`)).toEqual(
      [],
    );
  });

  test('stays linear on a long run of unclosed link brackets', () => {
    const headings = extractDocHeadings(`## a${'['.repeat(ATTACK_LENGTH)}`);
    expect(headings).toHaveLength(1);
  });
});
