import { GlobalErrorBoundary } from '@openthrottle/react-router-ui-global';
import {
  APP_URL,
  canonicalMeta,
  mergeRouteModuleMeta,
} from '@openthrottle/react-router-utils';
import * as React from 'react';

import type { Route } from '@/app/routes/+types/_index';
import { GlobalFooter } from '~/global/components/GlobalFooter';
import { ApexAgentsStrip } from '~/routing/home/components/ApexAgentsStrip';
import { ApexAppWindow } from '~/routing/home/components/ApexAppWindow';
import { ApexBringYourOwn } from '~/routing/home/components/ApexBringYourOwn';
import { ApexClose } from '~/routing/home/components/ApexClose';
import { ApexFaq } from '~/routing/home/components/ApexFaq';
import { ApexHero } from '~/routing/home/components/ApexHero';
import { ApexNumbers } from '~/routing/home/components/ApexNumbers';
import { ApexProduct } from '~/routing/home/components/ApexProduct';
import { ApexSetup } from '~/routing/home/components/ApexSetup';
import { APEX_META } from '~/routing/home/data/copy';

export const meta: Route.MetaFunction = mergeRouteModuleMeta((args) => {
  const { description, title } = APEX_META;

  return [
    { title },
    { content: description, name: 'description' },

    // Per-route canonical URL so duplicate-content signals stay correct.
    canonicalMeta(args.location.pathname),

    // Override the inherited root OG/Twitter title and description.
    { content: title, property: 'og:title' },
    { content: description, property: 'og:description' },
    { content: APP_URL, property: 'og:url' },
    { content: title, name: 'twitter:title' },
    { content: description, name: 'twitter:description' },
  ];
});

export default function Component(
  props: Route.ComponentProps,
): React.ReactElement {
  const { actionData: _a, matches: _m, params: _p } = props;

  // Hooks

  // Setup

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit

  return (
    /*
      `.apex` re-points the shadcn tokens at the always-dark Apex palette.
      `isolate` keeps the close band's glow, which reaches down behind the
      footer, inside this page.
    */
    <div className="apex isolate min-h-svh overflow-x-clip">
      <main>
        <ApexHero />
        <ApexAppWindow />
        <ApexAgentsStrip />
        <ApexNumbers />
        <ApexSetup />
        <ApexBringYourOwn />
        <ApexProduct />
        <ApexFaq />
        <ApexClose />
      </main>
      <GlobalFooter className="bg-transparent" />
    </div>
  );
}

export const ErrorBoundary = GlobalErrorBoundary;
