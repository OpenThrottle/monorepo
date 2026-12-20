/**
 * @description The app screenshots on the landing page, captured from the Mac
 * app running on its built-in demo data (`OT_SOURCE=demo`), so no real account
 * or spend shows. A row shows a crop of its shot, without the sidebar and tab
 * strip: `crop` places the image inside a frame of `aspect`.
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
    aspect: '4 / 3',
    crop: { left: '-31.8%', top: '-26.9%', width: '181.2%' },
    height: 1578,
    src: '/apex/plans.webp',
    width: 2200,
  },
  scheduled: {
    aspect: '16 / 10',
    crop: { left: '-21.3%', top: '-11.9%', width: '121.3%' },
    height: 1578,
    src: '/apex/scheduled.webp',
    width: 2200,
  },
  usage: {
    aspect: '16 / 10',
    crop: { left: '-21.3%', top: '-11.9%', width: '121.3%' },
    height: 1578,
    src: '/apex/usage.webp',
    width: 2200,
  },
} as const;
