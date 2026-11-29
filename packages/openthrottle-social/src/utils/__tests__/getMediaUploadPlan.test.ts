import { describe, expect, it } from 'vitest';

import { getMediaUploadPlan } from '../getMediaUploadPlan.ts';

const MB = 1024 * 1024;

describe('getMediaUploadPlan', () => {
  it('plans an image as one simple upload', () => {
    expect(getMediaUploadPlan('image', 40 * MB)).toEqual({
      chunks: 1,
      mode: 'simple',
    });
  });

  it('plans a video in 5 MB chunks, rounding up', () => {
    expect(getMediaUploadPlan('video', 5 * MB)).toEqual({
      chunks: 1,
      mode: 'chunked',
    });
    expect(getMediaUploadPlan('video', 5 * MB + 1)).toEqual({
      chunks: 2,
      mode: 'chunked',
    });
  });
});
