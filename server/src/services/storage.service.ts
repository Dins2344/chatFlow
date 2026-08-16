import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { env } from '../config/env.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('Storage');

/**
 * Where uploaded documents live.
 *
 * The local driver writes to `server/uploads/`, which makes the server
 * STATEFUL: a second instance cannot read the first one's files, and most
 * PaaS filesystems are wiped on restart or redeploy. That is fine for
 * development and a single box, and fatal the moment you scale out.
 *
 * The S3 driver removes that constraint. Any S3-compatible endpoint works
 * (AWS S3, Cloudflare R2, Backblaze B2, MinIO) — R2 is usually the cheapest
 * for this shape of workload because it does not charge egress.
 *
 * Keys are opaque: `documents/<uuid><ext>`. The original filename is stored
 * on the Document record, never used as a key, so a user cannot influence the
 * storage path (path traversal via `../../etc/passwd` as a filename).
 */
export interface StorageDriver {
  readonly name: string;
  /** Persists bytes and returns the key needed to read them back. */
  save(buffer: Buffer, originalName: string): Promise<string>;
  read(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
}

function keyFor(originalName: string): string {
  // path.extname on the untrusted name is safe (it only reads the suffix),
  // but clamp the length so a pathological extension cannot bloat the key.
  const ext = path.extname(originalName).slice(0, 10);
  return `documents/${crypto.randomUUID()}${ext}`;
}

class LocalStorageDriver implements StorageDriver {
  readonly name = 'local';
  private root: string;

  constructor() {
    this.root = path.join(process.cwd(), 'uploads');
    fs.mkdirSync(this.root, { recursive: true });
  }

  /** Resolves a key inside the upload root, refusing anything that escapes. */
  private resolve(key: string): string {
    const full = path.resolve(this.root, key);
    const root = path.resolve(this.root);
    if (full !== root && !full.startsWith(root + path.sep)) {
      throw new Error(`Refusing to access path outside uploads: ${key}`);
    }
    return full;
  }

  async save(buffer: Buffer, originalName: string): Promise<string> {
    const key = keyFor(originalName);
    const full = this.resolve(key);
    await fs.promises.mkdir(path.dirname(full), { recursive: true });
    await fs.promises.writeFile(full, buffer);
    return key;
  }

  async read(key: string): Promise<Buffer> {
    return fs.promises.readFile(this.resolve(key));
  }

  async delete(key: string): Promise<void> {
    try {
      await fs.promises.unlink(this.resolve(key));
    } catch (error) {
      // Already gone is success as far as callers are concerned.
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
}

class S3StorageDriver implements StorageDriver {
  readonly name = 's3';
  private client: S3Client;
  private bucket: string;

  constructor() {
    if (!env.S3_BUCKET || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) {
      throw new Error(
        'S3 storage requires S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY'
      );
    }
    this.bucket = env.S3_BUCKET;
    this.client = new S3Client({
      region: env.S3_REGION,
      // R2/MinIO need an explicit endpoint; plain AWS S3 does not.
      ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT } : {}),
      // Required by R2 and MinIO, harmless on AWS.
      forcePathStyle: Boolean(env.S3_ENDPOINT),
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY_ID,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      },
    });
  }

  async save(buffer: Buffer, originalName: string): Promise<string> {
    const key = keyFor(originalName);
    await this.client.send(
      new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: buffer })
    );
    return key;
  }

  async read(key: string): Promise<Buffer> {
    const result = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key })
    );
    if (!result.Body) {
      throw new Error(`Empty object body for ${key}`);
    }
    return Buffer.from(await result.Body.transformToByteArray());
  }

  async delete(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key })
    );
  }
}

let driver: StorageDriver | null = null;

export function getStorage(): StorageDriver {
  if (!driver) {
    driver = env.STORAGE_DRIVER === 's3'
      ? new S3StorageDriver()
      : new LocalStorageDriver();
    logger.info(`Using ${driver.name} storage`);
  }
  return driver;
}

export function isObjectStorageConfigured(): boolean {
  return env.STORAGE_DRIVER === 's3';
}
