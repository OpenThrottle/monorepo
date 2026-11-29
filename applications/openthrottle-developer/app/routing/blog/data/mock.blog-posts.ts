import type {
  BlogEditorAuthorFragment,
  BlogEditorTagFragment,
  BlogPostEditorPostFragment,
  BlogPostListRowFragment,
} from '~/__generated__/graphql';
import { BlogPostState } from '~/__generated__/graphql';

/** @description A draft last written by a person. */
export const MOCK_HUMAN_DRAFT: BlogPostListRowFragment = {
  __typename: 'BlogPostAdminObject',
  author: {
    __typename: 'BlogAuthorObject',
    displayName: 'Ada Lovelace',
    slug: 'ada',
  },
  id: 'post-human',
  lastEditedBy: 'visormatt',
  publishedAt: null,
  slug: 'hand-written-draft',
  state: BlogPostState.Draft,
  title: 'A hand-written draft',
  updatedAt: '2026-10-20T15:30:00.000Z',
};

/** @description A draft last written by the MCP service account. */
export const MOCK_AGENT_DRAFT: BlogPostListRowFragment = {
  __typename: 'BlogPostAdminObject',
  author: null,
  id: 'post-agent',
  lastEditedBy: 'openthrottle-mcp',
  publishedAt: null,
  slug: 'agent-drafted-release-notes',
  state: BlogPostState.Draft,
  title: 'Agent-drafted release notes',
  updatedAt: '2026-10-21T09:00:00.000Z',
};

/** @description A post scheduled for a future go-live time. */
export const MOCK_SCHEDULED_POST: BlogPostListRowFragment = {
  __typename: 'BlogPostAdminObject',
  author: {
    __typename: 'BlogAuthorObject',
    displayName: 'Ada Lovelace',
    slug: 'ada',
  },
  id: 'post-scheduled',
  lastEditedBy: null,
  publishedAt: '2026-11-01T17:00:00.000Z',
  slug: 'launch-day',
  state: BlogPostState.Scheduled,
  title: 'Launch day',
  updatedAt: '2026-10-22T12:00:00.000Z',
};

/** @description Every author the editor's author select offers. */
export const MOCK_BLOG_AUTHORS: BlogEditorAuthorFragment[] = [
  { __typename: 'BlogAuthorObject', displayName: 'Ada Lovelace', slug: 'ada' },
  {
    __typename: 'BlogAuthorObject',
    displayName: 'Grace Hopper',
    slug: 'grace',
  },
];

/** @description Every tag the editor's tag multi-select offers. */
export const MOCK_BLOG_TAGS: BlogEditorTagFragment[] = [
  { __typename: 'BlogTagObject', name: 'Engineering', slug: 'engineering' },
  { __typename: 'BlogTagObject', name: 'Releases', slug: 'releases' },
];

/** @description A draft as the `/blog/:postId` loader returns it. */
export const MOCK_EDITOR_DRAFT: BlogPostEditorPostFragment = {
  __typename: 'BlogPostAdminObject',
  author: {
    __typename: 'BlogAuthorObject',
    displayName: 'Ada Lovelace',
    slug: 'ada',
  },
  bodyMarkdown: '## Hello\n\nFirst paragraph.',
  coverImageAlt: null,
  coverImageUrl: null,
  excerpt: 'A short summary.',
  id: 'post-1',
  lastEditedBy: 'visormatt',
  publishedAt: null,
  seoDescription: null,
  seoTitle: null,
  slug: 'hello-world',
  state: BlogPostState.Draft,
  tags: [
    { __typename: 'BlogTagObject', name: 'Engineering', slug: 'engineering' },
  ],
  title: 'Hello world',
  updatedAt: '2026-10-20T15:30:00.000Z',
};

/** @description The same post after it went live. */
export const MOCK_EDITOR_LIVE: BlogPostEditorPostFragment = {
  ...MOCK_EDITOR_DRAFT,
  id: 'post-live',
  publishedAt: '2026-10-21T09:00:00.000Z',
  state: BlogPostState.Live,
  title: 'Already live',
};

/** @description The same post scheduled to go live at a future time. */
export const MOCK_EDITOR_SCHEDULED: BlogPostEditorPostFragment = {
  ...MOCK_EDITOR_DRAFT,
  id: 'post-scheduled',
  publishedAt: '2026-11-01T17:00:00.000Z',
  state: BlogPostState.Scheduled,
  title: 'Launch day',
};

/** @description The same post after it was archived (its `publishedAt` is kept). */
export const MOCK_EDITOR_ARCHIVED: BlogPostEditorPostFragment = {
  ...MOCK_EDITOR_LIVE,
  id: 'post-archived',
  state: BlogPostState.Archived,
  title: 'Old news',
};
