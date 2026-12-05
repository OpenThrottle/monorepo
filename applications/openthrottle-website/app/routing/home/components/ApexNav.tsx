import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';
import { Link } from 'react-router';

import { BrandLogo } from '~/global/components/BrandLogo';
import { isBlogEnabled } from '~/global/utils/blog-enabled';
import { APEX_NAV } from '~/routing/home/data/copy';

import { ApexNavMenu } from './ApexNavMenu';

export interface ApexNavProps {
  readonly className?: string;
}

/**
 * @description The landing page's top bar. From `md` up the section links sit
 * inline beside the CTA; below it they move into {@link ApexNavMenu}.
 */
export const ApexNav = (props: ApexNavProps): React.ReactElement => {
  const { className } = props;

  // Hooks

  // Setup
  const { ariaLabel, cta, homeLabel } = APEX_NAV;
  const blogEnabled = isBlogEnabled();
  const links = APEX_NAV.links.filter(
    (link) => !link.requiresBlog || blogEnabled,
  );

  // Handlers

  // Markup
  const linkItems = links.map((link) => {
    const linkClassName = `text-apex-paper/70 hover:text-apex-paper no-underline transition-colors`;

    if (link.kind === 'route') {
      return (
        <Link className={linkClassName} key={link.href} to={link.href}>
          {link.label}
        </Link>
      );
    }

    const isExternal = link.kind === 'external';

    return (
      <a
        className={linkClassName}
        href={link.href}
        key={link.href}
        rel={isExternal ? 'noreferrer' : undefined}
        target={isExternal ? '_blank' : undefined}
      >
        {link.label}
      </a>
    );
  });

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <header
      className={cn(
        'text-apex-paper flex items-center gap-2.5 py-3.5 md:gap-6 md:py-6 lg:gap-8',
        className,
      )}
      data-testid="ApexNav"
    >
      <a
        aria-label={homeLabel}
        className="text-apex-paper mr-auto text-[18px] no-underline md:text-[19px] lg:text-[21px]"
        href="#top"
      >
        <BrandLogo withWordmark={true} />
      </a>

      <nav
        aria-label={ariaLabel}
        className="hidden items-center gap-[22px] text-[14.5px] font-medium md:flex lg:gap-[30px] lg:text-[15px]"
      >
        {linkItems}
      </nav>

      <Link
        className="border-apex-paper/30 hover:border-apex-paper/60 text-apex-paper inline-flex min-h-11 items-center rounded-full border px-4 text-[14px] font-semibold whitespace-nowrap no-underline transition-colors md:px-[18px] md:text-[15px]"
        data-testid="ApexNavCta"
        to={cta.href}
      >
        {cta.label}
      </Link>

      <ApexNavMenu className="md:hidden" links={links} />
    </header>
  );
};
