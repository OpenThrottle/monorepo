import { atom } from 'jotai';

import type { CurrentUserFragment } from '~/__generated__/graphql';

export const userAtom = atom<CurrentUserFragment | null>(null);
