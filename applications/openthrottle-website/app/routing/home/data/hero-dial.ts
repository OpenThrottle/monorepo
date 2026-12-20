import type { CSSProperties } from 'react';

const RING_MASK = 'radial-gradient(closest-side, transparent 95.5%, #000 96%)';
const TICK_MASK = `radial-gradient(closest-side, transparent 90.5%, #000 91%, #000 97%, transparent 97.5%), conic-gradient(from 225deg, #000 0deg 271deg, transparent 271deg)`;

/**
 * @description The dial's stacked layers, back to front: the dark face, the
 * blue glow, the tick ring, the unlit track, the lit gradient arc, then two
 * covers that hide the arc beyond the needle (`--apex-sweep`).
 */
export const HERO_DIAL_LAYERS = [
  {
    background: `radial-gradient(closest-side, color-mix(in srgb, var(--apex-ink-void) 90%, transparent) 70%, color-mix(in srgb, var(--apex-ink-void) 72%, transparent) 100%)`,
    inset: '3%',
  },
  {
    background: `radial-gradient(closest-side, color-mix(in srgb, var(--apex-blue) 30%, transparent), transparent 100%)`,
    filter: 'blur(28px)',
    inset: '14%',
  },
  {
    WebkitMask: TICK_MASK,
    WebkitMaskComposite: 'source-in',
    background: `repeating-conic-gradient(from 225deg, color-mix(in srgb, var(--apex-paper) 50%, transparent) 0deg 0.7deg, transparent 0.7deg 6deg)`,
    inset: '0',
    mask: TICK_MASK,
    maskComposite: 'intersect',
  },
  {
    WebkitMask: RING_MASK,
    background: `conic-gradient(from 225deg, color-mix(in srgb, var(--apex-paper) 12%, transparent) 0deg 270deg, transparent 270deg)`,
    inset: '9%',
    mask: RING_MASK,
  },
  {
    WebkitMask: RING_MASK,
    background: `conic-gradient(from 225deg, var(--apex-blue-mist) 0deg, var(--apex-blue-glow) 105deg, var(--apex-blue) 235deg, var(--apex-blue) 270deg, transparent 270deg)`,
    inset: '9%',
    mask: RING_MASK,
  },
  {
    WebkitMask: RING_MASK,
    background: `conic-gradient(from 225deg, transparent 0deg var(--apex-sweep), var(--apex-ink-shade) var(--apex-sweep) 270deg, transparent 270deg)`,
    inset: '9%',
    mask: RING_MASK,
  },
  {
    WebkitMask: RING_MASK,
    background: `conic-gradient(from 225deg, transparent 0deg var(--apex-sweep), color-mix(in srgb, var(--apex-paper) 12%, transparent) var(--apex-sweep) 270deg, transparent 270deg)`,
    inset: '9%',
    mask: RING_MASK,
  },
] satisfies readonly CSSProperties[];
