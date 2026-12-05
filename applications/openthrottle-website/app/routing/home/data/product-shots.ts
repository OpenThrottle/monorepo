/**
 * @description The app screenshots on the landing page, exported from the
 * signed-off canvas to `public/apex/` as WebP at 2016×1265. A row shows a
 * crop of its shot: `crop` places the image inside a frame of `aspect`.
 */
export const PRODUCT_SHOTS = {
  appWindow: {
    aspect: '3024 / 1898',
    crop: undefined,
    height: 1265,
    src: '/apex/app-window.webp',
    width: 2016,
  },
  plans: {
    aspect: '16 / 11',
    crop: { left: '-37%', top: '-7%', width: '149%' },
    height: 1265,
    src: '/apex/plans.webp',
    width: 2016,
  },
  scheduled: {
    aspect: '16 / 10',
    crop: { left: '-15.5%', top: '-6%', width: '116%' },
    height: 1265,
    src: '/apex/scheduled.webp',
    width: 2016,
  },
  usage: {
    aspect: '16 / 11',
    crop: { left: '-37%', top: '-8%', width: '149%' },
    height: 1265,
    src: '/apex/usage.webp',
    width: 2016,
  },
} as const;
