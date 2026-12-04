import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';
import { Link } from 'react-router';

import { BrandLogo } from '~/global/components/BrandLogo';
import { GLOBAL_FOOTER } from '~/global/data/copy';
import { isBlogEnabled } from '~/global/utils/blog-enabled';

export interface GlobalFooterProps {
  /** Override the ink background, e.g. to let a section's glow show through. */
  readonly className?: string;
}

/**
 * @description The site footer bar: wordmark, then Docs, GitHub and (when
 * published) Blog, the sponsor prompt and the app version. Its colours are
 * the Apex ink and paper tokens, so it reads the same on every route.
 */
export const GlobalFooter = (props: GlobalFooterProps): React.ReactElement => {
  const { className } = props;

  // Hooks

  // Setup
  const {
    blogLink,
    docsLink,
    githubLink,
    homeLabel,
    navAriaLabel,
    openSource,
    sponsorLink,
    versionLabel,
  } = GLOBAL_FOOTER;
  const blogEnabled = isBlogEnabled();
  const linkClassName = `text-apex-paper/65 hover:text-apex-paper no-underline transition-colors`;

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <footer
      className={cn('bg-apex-ink text-apex-paper/60 px-5 md:px-8', className)}
      data-testid="GlobalFooter"
    >
      <div className="border-apex-paper/10 mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-8 gap-y-3 border-t pt-[26px] pb-[34px] text-[14px]">
        <Link
          aria-label={homeLabel}
          className="text-apex-paper basis-full text-[17px] no-underline md:mr-auto md:basis-auto"
          to="/"
        >
          <BrandLogo withWordmark={true} />
        </Link>

        <nav
          aria-label={navAriaLabel}
          className="flex flex-wrap items-center gap-x-8 gap-y-3"
        >
          <a
            className={linkClassName}
            href={docsLink.href}
            rel="noreferrer"
            target="_blank"
          >
            {docsLink.label}
          </a>
          <a
            className={linkClassName}
            href={githubLink.href}
            rel="noreferrer"
            target="_blank"
          >
            {githubLink.label}
          </a>
          {blogEnabled && (
            <Link className={linkClassName} to={blogLink.href}>
              {blogLink.label}
            </Link>
          )}
        </nav>

        <span>{openSource}</span>

        <span>
          {sponsorLink.prompt}{' '}
          <a
            className="text-apex-paper/80 hover:text-apex-paper underline underline-offset-4"
            href={sponsorLink.href}
            rel="noreferrer"
            target="_blank"
          >
            {sponsorLink.label}
          </a>
        </span>

        <span
          className="font-label text-[12px]"
          data-testid="GlobalFooterVersion"
        >
          {versionLabel} {__APP_VERSION__}
        </span>
      </div>
    </footer>
  );
};
