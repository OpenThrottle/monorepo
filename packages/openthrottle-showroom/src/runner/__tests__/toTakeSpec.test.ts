import { describe, expect, it } from 'vitest';

import { toTakeSpec } from '../toTakeSpec.ts';

describe('toTakeSpec', () => {
  it('maps a surface screenshot and drops alt and tweetIndex', () => {
    expect(
      toTakeSpec({
        alt: 'a usage page',
        capture: { demoState: 'seeded', kind: 'surface', path: '/usage' },
        kind: 'screenshot',
        tweetIndex: 0,
      }),
    ).toEqual({
      capture: { demoState: 'seeded', kind: 'surface', path: '/usage' },
      kind: 'screenshot',
    });
  });

  it('maps a flow screenshot', () => {
    expect(
      toTakeSpec({
        alt: 'a beat',
        capture: { beat: 2, flowId: '21-dashboard-tour', kind: 'flow' },
        kind: 'screenshot',
        tweetIndex: 0,
      }),
    ).toEqual({
      capture: { beat: 2, flowId: '21-dashboard-tour', kind: 'flow' },
      kind: 'screenshot',
    });
  });

  it('maps a clip', () => {
    expect(
      toTakeSpec({
        alt: 'a clip',
        flowId: '21-dashboard-tour',
        fromBeat: 1,
        kind: 'clip',
        maxSeconds: 12,
        toBeat: 3,
        tweetIndex: 0,
      }),
    ).toEqual({
      flowId: '21-dashboard-tour',
      fromBeat: 1,
      kind: 'clip',
      maxSeconds: 12,
      toBeat: 3,
    });
  });
});
