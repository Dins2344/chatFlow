import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { startTestDb, stopTestDb, clearDb, createAccount, createBot } from './helpers.js';
import { getEmbeddingProvider } from '../src/providers/provider.factory.js';
import { EmbeddingService } from '../src/services/embedding.service.js';
import { VectorStoreService } from '../src/services/vector-store.service.js';
import { IngestionService } from '../src/modules/documents/ingestion.service.js';
import { DocumentModel } from '../src/modules/documents/document.model.js';
import * as pdfParser from '../src/utils/pdf-parser.js';

vi.mock('../src/utils/pdf-parser.js', () => ({ parsePDF: vi.fn(), parseTextFile: vi.fn() }));

const fetchMock = vi.fn();

/** Answers like Gemini, tagging each vector with the number in its text. */
const ok = (_url: string, init: RequestInit) => {
  const { requests } = JSON.parse(init.body as string);
  return Response.json({
    embeddings: requests.map((r: { content: { parts: { text: string }[] } }) => ({
      values: [Number(r.content.parts[0].text), ...Array(1535).fill(0)],
    })),
  });
};
const quotaError = (quotaId: string) => () =>
  Response.json(
    {
      error: {
        message: 'You exceeded your current quota',
        details: [{ violations: [{ quotaId }] }, { retryDelay: '42s' }],
      },
    },
    { status: 429 }
  );
const requestsIn = (call: number) => JSON.parse(fetchMock.mock.calls[call][1].body).requests;

describe('Gemini embeddings', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    fetchMock.mockReset().mockImplementation(ok);
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('embeds questions and passages for their own roles, at the column size', async () => {
    const provider = getEmbeddingProvider();
    expect(await provider.generateEmbedding('7')).toHaveLength(1536);
    await provider.generateEmbeddings(['1']);

    expect(requestsIn(0)[0]).toMatchObject({ taskType: 'RETRIEVAL_QUERY', outputDimensionality: 1536 });
    expect(requestsIn(1)[0]).toMatchObject({ taskType: 'RETRIEVAL_DOCUMENT', outputDimensionality: 1536 });
  });

  it('paces a large document under the per-minute limit and keeps its order', async () => {
    const texts = Array.from({ length: 170 }, (_, i) => String(i));
    const result = getEmbeddingProvider().generateEmbeddings(texts);

    await vi.advanceTimersByTimeAsync(59_000);
    const sent = fetchMock.mock.calls.reduce((n, _c, i) => n + requestsIn(i).length, 0);
    expect(sent).toBeLessThan(100);

    await vi.runAllTimersAsync();
    expect((await result).map((v) => v[0])).toEqual(texts.map(Number));
  });

  it('waits as long as Gemini asks when a document hits the per-minute limit', async () => {
    fetchMock.mockImplementationOnce(quotaError('RequestsPerMinute-FreeTier'));
    const result = getEmbeddingProvider().generateEmbeddings(['1']);

    await vi.advanceTimersByTimeAsync(41_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.runAllTimersAsync();
    expect(await result).toHaveLength(1);
  });

  it('fails at once on a daily limit, and never keeps a visitor waiting', async () => {
    fetchMock.mockImplementation(quotaError('RequestsPerDay-FreeTier'));
    await expect(getEmbeddingProvider().generateEmbeddings(['1'])).rejects.toThrow(/daily limit/i);

    fetchMock.mockImplementation(quotaError('RequestsPerMinute-FreeTier'));
    await expect(getEmbeddingProvider().generateEmbedding('1')).rejects.toMatchObject({ statusCode: 429 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('rejects vectors of the wrong size', async () => {
    fetchMock.mockImplementation(() => Response.json({ embeddings: [{ values: [1, 2] }] }));
    await expect(getEmbeddingProvider().generateEmbedding('1')).rejects.toThrow();
  });
});

describe('ingestion', () => {
  beforeAll(startTestDb);
  afterAll(stopTestDb);
  beforeEach(clearDb);

  it('stores nothing for a document deleted while it was being embedded', async () => {
    const botId = await createBot(await createAccount());
    const doc = await DocumentModel.create({
      botId, fileName: 'a.txt', fileType: 'text', filePath: 'key', fileSize: 1, status: 'pending',
    });
    vi.mocked(pdfParser.parseTextFile).mockResolvedValue('We open at nine every morning.');
    vi.spyOn(EmbeddingService.prototype, 'embedBatch').mockImplementation(async () => {
      await DocumentModel.deleteOne({ _id: doc._id });
      return [[]];
    });
    const store = vi.spyOn(VectorStoreService.prototype, 'storeEmbeddings').mockResolvedValue();

    await new IngestionService().ingestDocument(doc._id.toString());
    expect(store).not.toHaveBeenCalled();
  });
});
