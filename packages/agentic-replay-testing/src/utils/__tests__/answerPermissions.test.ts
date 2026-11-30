import type { ConversationStreamChunk } from '@openthrottle/agentic-conversation-backend';
import {
  CONVERSATION_STREAM_CHUNK_KINDS,
  resolveAcpPermission,
} from '@openthrottle/agentic-conversation-backend';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { answerPermissions } from '../answerPermissions.ts';

vi.mock(
  '@openthrottle/agentic-conversation-backend',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('@openthrottle/agentic-conversation-backend')
      >();
    return { ...actual, resolveAcpPermission: vi.fn(() => true) };
  },
);

/** @description A permission_request chunk carrying `metadata`. */
function permissionChunk(
  metadata: Readonly<Record<string, unknown>>,
): ConversationStreamChunk {
  return {
    delta: '',
    done: false,
    kind: CONVERSATION_STREAM_CHUNK_KINDS.permissionRequest,
    metadata,
  };
}

beforeEach(() => {
  vi.mocked(resolveAcpPermission).mockClear();
});

describe('answerPermissions', () => {
  describe('a pending permission request', () => {
    it('answers it with the given option', () => {
      answerPermissions('allow-once')(permissionChunk({ requestId: 'req-1' }));

      expect(resolveAcpPermission).toHaveBeenCalledWith('req-1', 'allow-once');
    });

    it('cancels it when the option is null', () => {
      answerPermissions(null)(permissionChunk({ requestId: 'req-2' }));

      expect(resolveAcpPermission).toHaveBeenCalledWith('req-2', null);
    });
  });

  describe('chunks it leaves alone', () => {
    it('ignores the chunk that reports a resolution', () => {
      const chunk = permissionChunk({
        requestId: 'req-3',
        resolution: 'allow-once',
      });

      answerPermissions('allow-once')(chunk);

      expect(resolveAcpPermission).not.toHaveBeenCalled();
    });

    it('ignores a request without a string request id', () => {
      answerPermissions('allow-once')(permissionChunk({ requestId: 42 }));

      expect(resolveAcpPermission).not.toHaveBeenCalled();
    });

    it('ignores any other chunk kind', () => {
      const chunk: ConversationStreamChunk = {
        delta: 'hello',
        done: false,
        kind: CONVERSATION_STREAM_CHUNK_KINDS.text,
        metadata: { requestId: 'req-4' },
      };

      answerPermissions('allow-once')(chunk);

      expect(resolveAcpPermission).not.toHaveBeenCalled();
    });
  });
});
