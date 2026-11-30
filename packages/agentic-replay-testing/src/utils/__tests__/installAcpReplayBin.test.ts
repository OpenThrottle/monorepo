import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type {
  AcpTranscript,
  Transcript,
  TranscriptHeader,
} from '../../types/transcript.ts';
import {
  TRANSCRIPT_LINE_TYPES,
  TRANSCRIPT_PROTOCOLS,
  TRANSCRIPT_SCHEMA_VERSION,
  TRANSCRIPT_SURFACES,
} from '../../types/transcript.ts';
import { installAcpReplayBin } from '../installAcpReplayBin.ts';
import { serializeTranscript } from '../transcript.ts';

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

const ACP_TRANSCRIPT: AcpTranscript = {
  argv: ['acp'],
  exit: { code: 0, signal: null },
  frames: [{ from: 'client', message: { id: 0, method: 'initialize' } }],
  header: { ...HEADER, protocol: TRANSCRIPT_PROTOCOLS.acp },
  protocol: TRANSCRIPT_PROTOCOLS.acp,
  stderr: '',
};

const CLI_TRANSCRIPT: Transcript = {
  argv: ['-p', 'hello'],
  exit: { code: 0, signal: null },
  header: HEADER,
  protocol: TRANSCRIPT_PROTOCOLS.cli,
  stderr: '',
  stdin: '',
  stdout: ['{"type":"result"}'],
};

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'install-acp-replay-bin-'));
});

afterEach(() => {
  rmSync(dir, { force: true, recursive: true });
});

/** @description Write `text` as a transcript file and return its path. */
function writeTranscript(text: string): string {
  const path = join(dir, 'transcript.ndjson');
  writeFileSync(path, text, 'utf8');
  return path;
}

describe('installAcpReplayBin', () => {
  describe('an ACP transcript', () => {
    it('installs a bin that has not run yet', async () => {
      const path = writeTranscript(serializeTranscript(ACP_TRANSCRIPT));

      const replay = installAcpReplayBin(path, []);

      expect(existsSync(replay.bin)).toBe(true);
      expect(replay.transcript.frames).toEqual(ACP_TRANSCRIPT.frames);
      expect(replay.readReport()).toBeNull();
      await expect(replay.waitForExit(0)).resolves.toBe(false);
      replay.dispose();
    });

    it('removes the bin on dispose', () => {
      const path = writeTranscript(serializeTranscript(ACP_TRANSCRIPT));
      const replay = installAcpReplayBin(path, []);

      replay.dispose();

      expect(existsSync(replay.bin)).toBe(false);
    });
  });

  describe('a transcript it refuses', () => {
    it('throws on an unreadable transcript', () => {
      const path = writeTranscript('not json\n');

      expect(() => installAcpReplayBin(path, [])).toThrow(path);
    });

    it('throws on a CLI transcript', () => {
      const path = writeTranscript(serializeTranscript(CLI_TRANSCRIPT));

      expect(() => installAcpReplayBin(path, [])).toThrow(
        'not an acp transcript',
      );
    });
  });
});
