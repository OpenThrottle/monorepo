import { homedir } from 'node:os';

import { describe, expect, it } from 'vitest';

import type {
  AcpTranscript,
  TranscriptHeader,
} from '../../types/transcript.ts';
import {
  TRANSCRIPT_LINE_TYPES,
  TRANSCRIPT_PROTOCOLS,
  TRANSCRIPT_SCHEMA_VERSION,
  TRANSCRIPT_SURFACES,
} from '../../types/transcript.ts';
import { buildAcpFixtureText } from '../buildAcpFixtureText.ts';
import { parseTranscript, serializeTranscript } from '../transcript.ts';

const CWD = '/work/checkout';

const HEADER: TranscriptHeader = {
  backend: 'fake',
  cliVersion: '1.0.0',
  model: null,
  protocol: undefined,
  recordedAt: '2026-11-26T00:00:00.000Z',
  scenario: 'simple-turn',
  schemaVersion: TRANSCRIPT_SCHEMA_VERSION,
  surface: TRANSCRIPT_SURFACES.conversation,
  type: TRANSCRIPT_LINE_TYPES.header,
};

/**
 * @description What the recording shim captures: every transcript line after
 * the header, for a session whose one frame carries `message`.
 */
function capture(message: Readonly<Record<string, unknown>>): string {
  const transcript: AcpTranscript = {
    argv: ['acp'],
    exit: { code: 0, signal: null },
    frames: [{ from: 'client', message }],
    header: { ...HEADER, protocol: TRANSCRIPT_PROTOCOLS.acp },
    protocol: TRANSCRIPT_PROTOCOLS.acp,
    stderr: '',
  };
  return serializeTranscript(transcript).split('\n').slice(1).join('\n');
}

describe('buildAcpFixtureText', () => {
  describe('a clean capture', () => {
    it('returns an ACP transcript with the header prepended', () => {
      const ping = { id: 1, jsonrpc: '2.0', method: 'ping' };

      const result = buildAcpFixtureText(capture(ping), HEADER, CWD);

      expect(result.ok).toBe(true);
      const parsed = result.ok ? parseTranscript(result.text) : null;
      expect(parsed?.ok && parsed.transcript.protocol).toBe(
        TRANSCRIPT_PROTOCOLS.acp,
      );
      expect(
        parsed?.ok &&
          parsed.transcript.protocol === TRANSCRIPT_PROTOCOLS.acp &&
          parsed.transcript.frames,
      ).toEqual([{ from: 'client', message: ping }]);
    });

    it('sanitizes a machine path in the header cli version', () => {
      const header = { ...HEADER, cliVersion: `1.0.0 (${homedir()}/bin)` };

      const result = buildAcpFixtureText(capture({ id: 1 }), header, CWD);

      expect(result.ok && result.text).toContain('1.0.0 (<HOME>/bin)');
    });
  });

  describe('a capture it refuses', () => {
    it('reports an unreadable capture', () => {
      const result = buildAcpFixtureText('not json\n', HEADER, CWD);

      expect(result.ok).toBe(false);
      expect(!result.ok && result.error).toMatch(/^capture unreadable: /);
    });

    it('reports a machine path the shim left in a frame', () => {
      const leaky = { id: 1, params: { cwd: CWD } };

      const result = buildAcpFixtureText(capture(leaky), HEADER, CWD);

      expect(result.ok).toBe(false);
      expect(!result.ok && result.error).toMatch(/^sanitizer missed: /);
    });
  });
});
