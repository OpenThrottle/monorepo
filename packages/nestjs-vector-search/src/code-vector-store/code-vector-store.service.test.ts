import { createMock } from '@golevelup/ts-vitest';
import type { EmbeddingConfig } from '@openthrottle/node-client';
import { resolveEmbeddingConfig } from '@openthrottle/node-client';
import type { StoredChunk } from '@openthrottle/openthrottle-ide';
import { hashContent } from '@openthrottle/openthrottle-ide';
import type { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { CodeEmbedder } from '../code-embedder/code-embedder.types.ts';
import { CodeVectorStore } from './code-vector-store.service.ts';

const WORKSPACE = '/Users/dev/repo';

function defaultConfig(): EmbeddingConfig {
  const resolved = resolveEmbeddingConfig({});

  if (!resolved.ok) {
    throw new Error(resolved.detail);
  }

  return resolved.config;
}

const CONFIG = defaultConfig();

/** @description A well-formed 768-dim embedding (matches the code_embeddings column width). */
function buildEmbedding(): number[] {
  return Array.from({ length: 768 }, (_unused, i) => i / 768);
}

function buildStoredChunk(
  overrides: Partial<StoredChunk['chunk']> = {},
): StoredChunk {
  return {
    chunk: {
      content: 'export const x = 1;',
      endLine: 3,
      id: 'chunk-1',
      path: 'src/a.ts',
      startLine: 1,
      ...overrides,
    },
    embedding: Array.from({ length: 768 }, (_unused, i) => i / 768),
  };
}

describe('CodeVectorStore', () => {
  let dataSource: DataSource;
  let embedder: CodeEmbedder;
  let store: CodeVectorStore;

  function queryMock(): ReturnType<typeof vi.mocked<DataSource['query']>> {
    return vi.mocked(dataSource.query);
  }

  beforeEach(() => {
    dataSource = createMock<DataSource>();
    queryMock().mockResolvedValue([]);
    embedder = createMock<CodeEmbedder>();
    vi.mocked(embedder.getConfig).mockReturnValue(CONFIG);
    store = new CodeVectorStore(dataSource, embedder);
  });

  describe('clear', () => {
    it('deletes every chunk scoped to the workspace', async () => {
      await store.clear(WORKSPACE);

      const call = queryMock().mock.calls[0];
      const sql = call?.[0] ?? '';
      const params = call?.[1] ?? [];
      expect(sql).toContain(
        'DELETE FROM code_embeddings WHERE workspace_root = $1',
      );
      expect(params).toEqual([WORKSPACE]);
    });
  });

  describe('count', () => {
    it('returns the COUNT(*) for the workspace as a number', async () => {
      queryMock().mockResolvedValueOnce([{ count: '12' }]);
      const total = await store.count(WORKSPACE);

      const call = queryMock().mock.calls[0];
      const sql = call?.[0] ?? '';
      const params = call?.[1] ?? [];
      expect(sql).toContain('COUNT(*)');
      expect(sql).toContain('WHERE workspace_root = $1');
      expect(params).toEqual([WORKSPACE]);
      expect(total).toBe(12);
    });

    it('returns 0 when there are no rows', async () => {
      queryMock().mockResolvedValueOnce([]);
      expect(await store.count(WORKSPACE)).toBe(0);
    });
  });

  describe('deleteByPaths', () => {
    it('deletes only the given paths via ANY()', async () => {
      await store.deleteByPaths(WORKSPACE, ['src/a.ts', 'src/b.ts']);

      const call = queryMock().mock.calls[0];
      const sql = call?.[0] ?? '';
      const params = call?.[1] ?? [];
      expect(sql).toContain('path = ANY($2)');
      expect(params).toEqual([WORKSPACE, ['src/a.ts', 'src/b.ts']]);
    });

    it('is a no-op (no query) when paths is empty', async () => {
      await store.deleteByPaths(WORKSPACE, []);
      expect(queryMock()).not.toHaveBeenCalled();
    });
  });

  describe('query', () => {
    it('passes the vector literal + topK and maps rows to VectorMatch with [0,1] score', async () => {
      queryMock().mockResolvedValueOnce([
        {
          content: 'hello',
          end_line: '9',
          id: 'c1',
          path: 'src/a.ts',
          similarity: '0.87',
          start_line: '4',
        },
      ]);

      const embedding = buildEmbedding();
      const matches = await store.query(WORKSPACE, embedding, 5);

      const call = queryMock().mock.calls[0];
      const sql = call?.[0] ?? '';
      const params = call?.[1] ?? [];
      expect(sql).toContain('1 - (embedding <=> $1::vector) AS similarity');
      expect(sql).toContain('ORDER BY embedding <=> $1::vector');
      // Only vectors from the configured model are comparable.
      expect(sql).toContain('embedding IS NOT NULL');
      expect(sql).toContain('embedding_model = $4');
      expect(params).toEqual([
        `[${embedding.join(',')}]`,
        WORKSPACE,
        5,
        'nomic-embed-text-v1.5',
      ]);

      expect(matches).toEqual([
        {
          chunk: {
            content: 'hello',
            endLine: 9,
            id: 'c1',
            path: 'src/a.ts',
            startLine: 4,
          },
          score: 0.87,
        },
      ]);
    });

    it('rejects an embedding whose width differs from the column (no query)', async () => {
      await expect(store.query(WORKSPACE, [0.1, 0.2, 0.3], 5)).rejects.toThrow(
        /3 dimensions.*768/u,
      );
      expect(queryMock()).not.toHaveBeenCalled();
    });

    it('rejects a non-finite embedding slot (no query)', async () => {
      const embedding = buildEmbedding();
      embedding[10] = Number.NaN;
      await expect(store.query(WORKSPACE, embedding, 5)).rejects.toThrow(
        /non-finite.*index 10/u,
      );
      expect(queryMock()).not.toHaveBeenCalled();
    });

    it('rejects an Infinity embedding slot (no query)', async () => {
      const embedding = buildEmbedding();
      embedding[7] = Number.POSITIVE_INFINITY;
      await expect(store.query(WORKSPACE, embedding, 5)).rejects.toThrow(
        /non-finite.*index 7/u,
      );
      expect(queryMock()).not.toHaveBeenCalled();
    });
  });

  describe('upsert', () => {
    it('is a no-op when there are no records', async () => {
      await store.upsert(WORKSPACE, []);
      expect(queryMock()).not.toHaveBeenCalled();
    });

    it('throws when the embedder has no config (nothing could have been embedded)', async () => {
      vi.mocked(embedder.getConfig).mockReturnValue(undefined);
      await expect(
        store.upsert(WORKSPACE, [buildStoredChunk()]),
      ).rejects.toThrow(/not configured/u);
      expect(queryMock()).not.toHaveBeenCalled();
    });

    it('emits an ON CONFLICT (id) upsert with a ::vector cast and provenance columns', async () => {
      const record = buildStoredChunk();
      await store.upsert(WORKSPACE, [record]);

      const call = queryMock().mock.calls[0];
      const sql = call?.[0] ?? '';
      // TypeORM 1.x types query parameters as an array or a named-parameter object.
      const params: readonly unknown[] = Array.isArray(call?.[1])
        ? call[1]
        : [];
      expect(sql).toContain('INSERT INTO code_embeddings');
      expect(sql).toContain('ON CONFLICT (id) DO UPDATE SET');
      expect(sql).toContain('$8::vector');
      // 10 columns for one record.
      expect(params).toHaveLength(10);
      expect(params[0]).toBe('chunk-1');
      expect(params[1]).toBe(WORKSPACE);
      expect(sql).toContain('embedding_model = EXCLUDED.embedding_model');
      // content_hash covers the exact embedded text: the document prefix + content.
      expect(params[6]).toBe(
        hashContent(`search_document: ${record.chunk.content}`),
      );
      expect(params[7]).toBe(`[${record.embedding.join(',')}]`);
      expect(params[8]).toBe('nomic-embed-text-v1.5');
      expect(params[9]).toBe(768);
    });

    it('rejects a record whose embedding width differs from the column (no insert)', async () => {
      const record = buildStoredChunk();
      const malformed: StoredChunk = { ...record, embedding: [0.1, 0.2, 0.3] };
      await expect(store.upsert(WORKSPACE, [malformed])).rejects.toThrow(
        /3 dimensions.*768/u,
      );
      expect(queryMock()).not.toHaveBeenCalled();
    });

    it('rejects a record with a non-finite embedding slot (no insert)', async () => {
      const record = buildStoredChunk();
      const embedding = [...record.embedding];
      embedding[42] = Number.NEGATIVE_INFINITY;
      const malformed: StoredChunk = { ...record, embedding };
      await expect(store.upsert(WORKSPACE, [malformed])).rejects.toThrow(
        /non-finite.*index 42/u,
      );
      expect(queryMock()).not.toHaveBeenCalled();
    });

    it('batches large record sets into multiple INSERTs', async () => {
      const records = Array.from({ length: 250 }, (_unused, i) =>
        buildStoredChunk({ id: `chunk-${i}` }),
      );
      await store.upsert(WORKSPACE, records);

      // 250 records with a 200-row batch size => 2 INSERT statements.
      expect(queryMock()).toHaveBeenCalledTimes(2);
      expect(queryMock().mock.calls[0]?.[1]).toHaveLength(200 * 10);
      expect(queryMock().mock.calls[1]?.[1]).toHaveLength(50 * 10);
    });
  });
});
