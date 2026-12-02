import { describe, expect, it } from 'vitest';

import { getUiRequirements } from '../uiRequirements.ts';

describe('getUiRequirements', () => {
  it('returns only the ui: lines, trimmed, prefix kept', () => {
    expect(
      getUiRequirements([
        'tests pass',
        '  ui: /evals shows the toolbar ',
        'UI: /x',
        'build ui: later',
        'ui:',
      ]),
    ).toEqual(['ui: /evals shows the toolbar', 'UI: /x', 'ui:']);
  });

  it('returns nothing when no line opts in', () => {
    expect(getUiRequirements(['a', 'b'])).toEqual([]);
    expect(getUiRequirements([])).toEqual([]);
  });
});
