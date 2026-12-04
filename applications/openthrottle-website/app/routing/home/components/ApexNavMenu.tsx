import {
  cn,
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from '@openthrottle/react-router-shadcn';
import * as React from 'react';
import { Link } from 'react-router';

import { BrandLogo } from '~/global/components/BrandLogo';
import type { ApexNavLink } from '~/routing/home/data/copy';
import { APEX_NAV } from '~/routing/home/data/copy';
import { formatOrdinal } from '~/routing/home/utils/format';

export interface ApexNavMenuProps {
  readonly className?: string;
  /** The nav links, already filtered for the blog flag. */
  readonly links: readonly ApexNavLink[];
}

/**
 * @description The phone menu: a 44px button that opens a full-screen sheet
 * of large section links with the CTA at the bottom. An in-page link closes
 * the sheet first and scrolls once it has gone, so the scroll lock and the
 * focus return cannot fight the jump.
 */
export const ApexNavMenu = (props: ApexNavMenuProps): React.ReactElement => {
  const { className, links } = props;

  // Hooks
  const [open, setOpen] = React.useState(false);
  const pendingHash = React.useRef<string | undefined>(undefined);

  // Setup
  const { cta, homeLabel, menu } = APEX_NAV;
  const iconButtonClassName = `border-apex-paper/20 bg-apex-paper/5 text-apex-paper flex size-11 flex-none items-center justify-center rounded-xl border`;
  const rowClassName = `apex-display border-apex-paper/12 text-apex-paper flex min-h-16 items-center justify-between border-t text-[26px] no-underline`;

  // Handlers
  const handleAnchorClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ): void => {
    event.preventDefault();
    pendingHash.current = href;
    setOpen(false);
  };

  const handleCloseAutoFocus = (event: Event): void => {
    const hash = pendingHash.current;

    if (hash === undefined) {
      return;
    }

    event.preventDefault();
    pendingHash.current = undefined;
    window.setTimeout(() => {
      window.history.pushState(null, '', hash);
      document.getElementById(hash.slice(1))?.scrollIntoView();
    }, 0);
  };

  // Markup
  const renderIcon = (path: string): React.ReactElement => {
    return (
      <svg
        aria-hidden="true"
        className="size-[18px]"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.6"
        viewBox="0 0 18 18"
      >
        <path d={path} />
      </svg>
    );
  };

  const arrowIcon = (
    <svg
      aria-hidden="true"
      className="text-apex-blue-light size-3.5"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="1.5"
      viewBox="0 0 14 14"
    >
      <path d="M4 10L10 4M5 4h5v5" />
    </svg>
  );

  const rows = links.map((link, index) => {
    const isExternal = link.kind === 'external';
    const numberLabel = (
      <span className="font-label text-apex-blue-light text-[12px] font-normal tracking-[0.08em]">
        {formatOrdinal(index)}
      </span>
    );
    const marker = isExternal ? arrowIcon : numberLabel;

    if (link.kind === 'anchor') {
      return (
        <a
          className={rowClassName}
          href={link.href}
          key={link.href}
          onClick={(event) => handleAnchorClick(event, link.href)}
        >
          {link.label}
          {marker}
        </a>
      );
    }

    if (link.kind === 'route') {
      return (
        <SheetClose asChild={true} key={link.href}>
          <Link className={rowClassName} to={link.href}>
            {link.label}
            {marker}
          </Link>
        </SheetClose>
      );
    }

    return (
      <a
        className={rowClassName}
        href={link.href}
        key={link.href}
        rel="noreferrer"
        target="_blank"
      >
        {link.label}
        {marker}
      </a>
    );
  });

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <Sheet onOpenChange={setOpen} open={open}>
      <SheetTrigger
        aria-label={menu.open}
        className={cn(iconButtonClassName, className)}
        data-testid="ApexNavMenu"
      >
        {renderIcon('M3 6h12M3 12h12')}
      </SheetTrigger>
      <SheetContent
        aria-describedby={undefined}
        className="bg-apex-ink text-apex-paper font-body inset-0 flex h-full w-full flex-col gap-0 border-l-0 p-0 sm:max-w-none [&>button:last-child]:hidden"
        data-testid="ApexNavMenuSheet"
        onCloseAutoFocus={handleCloseAutoFocus}
      >
        <div className="flex h-full flex-col bg-[radial-gradient(110%_60%_at_80%_0%,color-mix(in_srgb,var(--apex-blue)_22%,transparent),transparent_60%)] px-5 pb-7">
          <div className="flex items-center gap-2.5 py-3.5">
            <SheetTitle className="sr-only">{menu.title}</SheetTitle>
            <a
              aria-label={homeLabel}
              className="text-apex-paper mr-auto text-[18px] no-underline"
              href="#top"
              onClick={(event) => handleAnchorClick(event, '#top')}
            >
              <BrandLogo withWordmark={true} />
            </a>
            <SheetClose aria-label={menu.close} className={iconButtonClassName}>
              {renderIcon('M4 4l10 10M14 4L4 14')}
            </SheetClose>
          </div>
          <nav
            aria-label={APEX_NAV.ariaLabel}
            className="border-apex-paper/12 mt-7 flex flex-col border-b"
          >
            {rows}
          </nav>
          <div className="mt-auto flex flex-col gap-3.5">
            <SheetClose asChild={true}>
              <Link
                className="bg-apex-blue-action flex min-h-[52px] items-center justify-center rounded-full text-[16px] font-semibold text-white no-underline"
                to={cta.href}
              >
                {cta.label}
              </Link>
            </SheetClose>
            <p className="font-label text-apex-paper/60 m-0 text-center text-[12px]">
              {menu.requirements}
            </p>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};
