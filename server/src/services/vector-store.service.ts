import pgvector from 'pgvector/pg';
import { getPgPool } from '../config/pgvector.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('VectorStore');

export interface EmbeddingRecord {
  documentId: string;
  botId: string;
  chunkIndex: number;
  content: string;
  embedding: number[];
  metadata: Record<string, unknown>;
}

export interface SearchResult {
  content: string;
  chunkIndex: number;
  documentId: string;
  similarity: number;
  metadata: Record<string, unknown>;
}

export class VectorStoreService {
  /**
   * Store embedding records in pgvector.
   */
  async storeEmbeddings(records: EmbeddingRecord[]): Promise<void> {
    const pool = getPgPool();

    for (const record of records) {
      await pool.query(
        `INSERT INTO embeddings (document_id, bot_id, chunk_index, content, embedding, metadata)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          record.documentId,
          record.botId,
          record.chunkIndex,
          record.content,
          pgvector.toSql(record.embedding),
          JSON.stringify(record.metadata),
        ]
      );
    }

    logger.info(`Stored ${records.length} embeddings`);
  }

  /**
   * Search for similar content using cosine similarity.
   */
  async searchSimilar(
    botId: string,
    queryEmbedding: number[],
    topK: number = 5
  ): Promise<SearchResult[]> {
    const pool = getPgPool();

    const result = await pool.query(
      `SELECT
         content,
         chunk_index as "chunkIndex",
         document_id as "documentId",
         1 - (embedding <=> $1) as similarity,
         metadata
       FROM embeddings
       WHERE bot_id = $2
       ORDER BY embedding <=> $1
       LIMIT $3`,
      [pgvector.toSql(queryEmbedding), botId, topK]
    );

    return result.rows.map((row) => ({
      content: row.content,
      chunkIndex: row.chunkIndex,
      documentId: row.documentId,
      similarity: parseFloat(row.similarity),
      metadata: row.metadata,
    }));
  }

  /**
   * Delete all embeddings for a specific document.
   */
  async deleteByDocument(documentId: string): Promise<void> {
    const pool = getPgPool();
    await pool.query('DELETE FROM embeddings WHERE document_id = $1', [documentId]);
    logger.info(`Deleted embeddings for document ${documentId}`);
  }

  /**
   * Delete all embeddings for a specific bot.
   */
  async deleteByBot(botId: string): Promise<void> {
    const pool = getPgPool();
    await pool.query('DELETE FROM embeddings WHERE bot_id = $1', [botId]);
    logger.info(`Deleted all embeddings for bot ${botId}`);
  }

  /**
   * Get embedding count for a bot.
   */
  async getCountByBot(botId: string): Promise<number> {
    const pool = getPgPool();
    const result = await pool.query(
      'SELECT COUNT(*) as count FROM embeddings WHERE bot_id = $1',
      [botId]
    );
    return parseInt(result.rows[0].count, 10);
  }
}
