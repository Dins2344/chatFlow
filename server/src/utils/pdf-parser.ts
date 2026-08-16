import pdf from 'pdf-parse';
import { getStorage } from '../services/storage.service.js';

export interface ParsedPDF {
  text: string;
  numPages: number;
  info: Record<string, unknown>;
}

/**
 * Both parsers take a STORAGE KEY, not a filesystem path.
 *
 * Reading through the storage driver is what lets the same code work whether
 * bytes live on local disk or in S3 — and therefore what lets the server run
 * on more than one instance.
 */
export async function parsePDF(storageKey: string): Promise<ParsedPDF> {
  const dataBuffer = await getStorage().read(storageKey);
  const data = await pdf(dataBuffer);

  return {
    text: data.text,
    numPages: data.numpages,
    info: data.info as Record<string, unknown>,
  };
}

export async function parseTextFile(storageKey: string): Promise<string> {
  const buffer = await getStorage().read(storageKey);
  return buffer.toString('utf-8');
}
