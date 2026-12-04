/**
 * @description apex's OAuth Client ID Metadata Document. otd sends its URL as the `client_id` to MCP
 * servers that support CIMD, and they fetch it from this site, so it must say exactly what otd
 * sends. These are the fields apex's `the_client_metadata_document_agrees_with_the_client` test
 * pins against its canonical copy (OpenThrottle/apex `crates/oauth/client-metadata.json`).
 */
import { readFileSync } from 'node:fs';

import { describe, expect, test } from 'vitest';

const SERVED_PATH = '/oauth/client-metadata.json';
const CLIENT_METADATA_URL = `https://openthrottle.ai${SERVED_PATH}`;

const readJson = (relativePath: string): unknown => {
  const text = readFileSync(new URL(relativePath, import.meta.url), 'utf8');

  return JSON.parse(text);
};

describe('public/oauth/client-metadata.json', () => {
  test('matches what otd sends as a public CIMD client', () => {
    const document = readJson(`../public${SERVED_PATH}`);

    expect(document).toEqual({
      client_id: CLIENT_METADATA_URL,
      client_name: 'OpenThrottle',
      client_uri: 'https://openthrottle.ai',
      grant_types: ['authorization_code', 'refresh_token'],
      redirect_uris: ['http://127.0.0.1/callback'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    });
  });

  test('its client_id is an https URL naming the path it is served from', () => {
    const url = new URL(CLIENT_METADATA_URL);

    expect(url.protocol).toBe('https:');
    expect(url.pathname).toBe(SERVED_PATH);
  });

  test('vercel.json gives the path its JSON content type and cache header', () => {
    const config = readJson('../vercel.json');

    expect(config).toMatchObject({
      headers: expect.arrayContaining([
        {
          headers: expect.arrayContaining([
            { key: 'Cache-Control', value: 'public, max-age=3600' },
            { key: 'Content-Type', value: 'application/json; charset=utf-8' },
          ]),
          source: SERVED_PATH,
        },
      ]),
    });
  });
});
