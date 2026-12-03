import { describe, expect, it } from 'vitest';

import { parseIndexClaims, parseIndexEntries } from '../memory-claims.ts';

describe('parseIndexEntries', () => {
  it.each([
    ['em dash', '- [Title](file.md) — the hook', 'the hook'],
    ['hyphen', '- [Title](file.md) - the hook', 'the hook'],
    ['double hyphen', '- [Title](file.md) -- the hook', 'the hook'],
    ['colon', '- [Title](file.md): the hook', 'the hook'],
    ['no separator', '- [Title](file.md) the hook', 'the hook'],
    ['no space at all', '- [Title](file.md)—the hook', 'the hook'],
    ['star bullet', '* [Title](file.md) — the hook', 'the hook'],
    ['indented', '   - [Title](file.md)   —   the hook  ', 'the hook  '],
    ['nothing after the link', '- [Title](file.md)', ''],
    ['only a separator', '- [Title](file.md) —', ''],
    ['a second dash stays in the hook', '- [Title](file.md) --- x', '- x'],
  ])('reads %s', (_label, line, hook) => {
    expect(parseIndexEntries(line)).toEqual([
      { file: 'file.md', hook, line: 1, title: 'Title' },
    ]);
  });

  it('numbers lines from 1 and skips non-entries', () => {
    const entries = parseIndexEntries(
      '# Memory Index\n\n- [A](a.md) — one\nplain text\n- [B](b.md) — two',
    );

    expect(entries).toEqual([
      { file: 'a.md', hook: 'one', line: 3, title: 'A' },
      { file: 'b.md', hook: 'two', line: 5, title: 'B' },
    ]);
  });

  it.each([
    '[Title](file.md) — no bullet',
    '- Title (file.md) — no brackets',
    '- [Title] — no target',
    '- [Title](file.md — unclosed',
    '- [Title](file.md) — hook\r',
    '',
  ])('does not read %j', (line) => {
    expect(parseIndexEntries(line)).toEqual([]);
  });
});

describe('parseIndexClaims', () => {
  it('extracts PR and plan claims from entry hooks', () => {
    const claims = parseIndexClaims(
      '- [A](a.md) — PR #435 merged\n- [B](b.md) — plan 70377fcc DONE',
    );

    expect(
      claims.prs.map((claim) => {
        return [claim.number, claim.state, claim.line, claim.title];
      }),
    ).toEqual([[435, 'MERGED', 1, 'A']]);
    expect(
      claims.plans.map((claim) => {
        return [claim.planId, claim.line, claim.title];
      }),
    ).toEqual([['70377fcc', 2, 'B']]);
  });

  it('ignores claims in the link title and on non-entry lines', () => {
    const claims = parseIndexClaims(
      '- [PR #9 merged](a.md) — nothing\nPR #10 merged\n',
    );

    expect(claims.prs).toEqual([]);
  });
});
