import pg from 'pg';
import pgvector from 'pgvector/pg';
import { env } from './env.js';

const { Pool } = pg;

let pool: pg.Pool | null = null;

export function getPgPool(): pg.Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: env.PG_CONNECTION_STRING,
      max: 10,
    });

    pool.on('error', (err) => {
      console.error('PostgreSQL pool error:', err.message);
    });
  }

  return pool;
}

export async function initPgVector(): Promise<void> {
  const client = await getPgPool().connect();

  try {
    // Create extension
    await client.query('CREATE EXTENSION IF NOT EXISTS vector');

    // Register pgvector types
    await pgvector.registerTypes(client);

    await client.query(`
      CREATE TABLE IF NOT EXISTS embeddings (
        id BIGSERIAL PRIMARY KEY,
        document_id VARCHAR(24) NOT NULL,
        bot_id VARCHAR(24) NOT NULL,
        chunk_index INTEGER NOT NULL,
        content TEXT NOT NULL,
        embedding vector(1536),
        metadata JSONB DEFAULT '{}'::jsonb,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // Create HNSW index for fast similarity search
    await client.query(`
      CREATE INDEX IF NOT EXISTS embeddings_hnsw_idx
        ON embeddings USING hnsw (embedding vector_cosine_ops)
    `);

    // Create index for filtering by bot_id
    await client.query(`
      CREATE INDEX IF NOT EXISTS embeddings_bot_id_idx
        ON embeddings (bot_id)
    `);

    // Create index for filtering by document_id
    await client.query(`
      CREATE INDEX IF NOT EXISTS embeddings_document_id_idx
        ON embeddings (document_id)
    `);

    console.log('✅ PostgreSQL + pgvector initialized');
  } catch (error) {
    console.error('❌ pgvector initialization failed:', error);
    throw error;
  } finally {
    client.release();
  }
}

export async function disconnectPg(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
