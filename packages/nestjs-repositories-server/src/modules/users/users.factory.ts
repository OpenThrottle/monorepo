/**
 * @description Fishery factory for {@link User}. Use in tests to build mock users.
 */

import { faker } from '@faker-js/faker';
import { Factory } from 'fishery';

import type { User } from './user.entity.ts';

/**
 * @description Factory for building User-shaped objects (plain data for mocks / tests): a live, enabled
 * user by default. Override any field via .build({ githubUsername: '...' }) or
 * .buildList(3, { email: 'a@b.com' }).
 * @public
 */
export const usersFactory = Factory.define<User>(() => ({
  createdAt: faker.date.past(),
  deletedAt: null,
  disabledAt: faker.helpers.arrayElement([null, faker.date.recent()]),
  email: faker.helpers.arrayElement([null, faker.internet.email()]),
  githubUsername: faker.internet.username(),
  id: faker.string.uuid(),
  passwordHash: faker.helpers.arrayElement([
    null,
    '$2b$10$dummy.hash.for.tests',
  ]),
  roles: [],
  updatedAt: faker.date.recent(),
}));
