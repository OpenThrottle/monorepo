import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { RuleTester } from '@typescript-eslint/rule-tester';
import { afterAll, describe, expect, it } from 'vitest';

import { componentPrimitiveShape } from '../rules/componentPrimitiveShape.ts';
import { hookPrimitiveShape } from '../rules/hookPrimitiveShape.ts';
import { preHooksUnpack } from '../rules/preHooksUnpack.ts';
import { routePrimitiveShape } from '../rules/routePrimitiveShape.ts';

/**
 * Contract test: the `@tools/generators` component template MUST pass the
 * `component-primitive-shape` rule. This ties the two together — changing the
 * template without updating the rule (or vice versa) fails CI, so the generator
 * (the source of truth) and the enforcer can never drift.
 */

// tools/dotfiles/src/__tests__ -> tools/
const TOOLS_ROOT = join(__dirname, '..', '..', '..');

const readTemplate = (relativeToTools: string): string => {
  return readFileSync(join(TOOLS_ROOT, relativeToTools), 'utf-8');
};

const REACT_TEMPLATE = `generators/src/generators/react/files/component/__name__.tsx`;
const REACT_ROUTER_TEMPLATE = `generators/src/generators/react-router/files/component/__name__.tsx`;
const ROUTE_TEMPLATE = `generators/src/generators/react-router/files/route/__name__.tsx`;
const REACT_HOOK_TEMPLATE = `generators/src/generators/react/files/hook/__name__.tsx`;
const REACT_ROUTER_HOOK_TEMPLATE = `generators/src/generators/react-router/files/hook/__name__.tsx`;

/** @description Fills the hook template's EJS placeholders the way the generator does. */
const renderHookTemplate = (relativeToTools: string): string => {
  return readTemplate(relativeToTools)
    .replace(/<%= namePascal %>/g, 'UseSampleThing')
    .replace(/<%= name %>/g, 'useSampleThing');
};

// The two component templates are byte-identical; assert that so the single
// RuleTester run below genuinely covers both.
describe('generator component templates', () => {
  it('react and react-router component templates stay byte-identical', () => {
    expect(readTemplate(REACT_TEMPLATE)).toBe(
      readTemplate(REACT_ROUTER_TEMPLATE),
    );
  });
});

RuleTester.afterAll = afterAll;
RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: {
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

ruleTester.run('generator-template-contract', componentPrimitiveShape, {
  invalid: [],
  valid: [
    {
      code: readTemplate(REACT_ROUTER_TEMPLATE).replace(
        /<%= name %>/g,
        'SampleWidget',
      ),
      filename: 'SampleWidget.tsx',
    },
  ],
});

// The route template MUST pass the route-primitive-shape rule — same drift
// guard for the routing layer. Fill both EJS placeholders (`<%= name %>` and
// `<%= namePascal %>`) with a valid route/segment name.
ruleTester.run('route-template-contract', routePrimitiveShape, {
  invalid: [],
  valid: [
    {
      code: readTemplate(ROUTE_TEMPLATE)
        .replace(/<%= namePascal %>/g, 'SampleRoute')
        .replace(/<%= name %>/g, 'sample-route'),
      filename: 'sample-route.tsx',
    },
  ],
});

// Both generated surfaces MUST pass the pre-Hooks unpack rule — the component
// template's `const {} = props;` and the route template's `const { … } = props;`
// sit before `// Hooks`. This guards against a template edit sliding the unpack
// below a marker.
ruleTester.run('pre-hooks-unpack template contract', preHooksUnpack, {
  invalid: [],
  valid: [
    {
      code: readTemplate(REACT_ROUTER_TEMPLATE).replace(
        /<%= name %>/g,
        'SampleWidget',
      ),
      filename: 'SampleWidget.tsx',
    },
    {
      code: readTemplate(ROUTE_TEMPLATE)
        .replace(/<%= namePascal %>/g, 'SampleRoute')
        .replace(/<%= name %>/g, 'sample-route'),
      filename: 'sample-route.tsx',
    },
  ],
});

// Both hook templates MUST pass the hook-primitive-shape rule
// (docs/monorepo/hook-primitive-shape.md). Each is rendered and checked on its
// own rather than asserted byte-identical, so a template edit that breaks the
// rule fails here whichever generator it lands in. The filenames differ only
// because RuleTester rejects two identical cases.
ruleTester.run('hook-template-contract', hookPrimitiveShape, {
  invalid: [],
  valid: [
    {
      code: renderHookTemplate(REACT_HOOK_TEMPLATE),
      filename: 'packages/sample/src/hooks/useSampleThing.tsx',
    },
    {
      code: renderHookTemplate(REACT_ROUTER_HOOK_TEMPLATE),
      filename: 'applications/sample/app/global/hooks/useSampleThing.tsx',
    },
  ],
});
