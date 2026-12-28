import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import type { ChatMessage } from '../src/providers/ai-provider.interface.js';

// Only the paid network calls and pgvector are faked. Redis is genuinely
// unreachable here (see setup.ts), which is what the outage test relies on.
const generateResponse = vi.hoisted(() => vi.fn());
vi.mock('../src/providers/provider.factory.js', () => ({
  getEmbeddingProvider: () => ({}),
  getChatProvider: () => ({ generateResponse }),
}));

import {
  api,
  startTestDb,
  stopTestDb,
  clearDb,
  createAccount,
  createBot,
} from './helpers.js';
import { EmbeddingService } from '../src/services/embedding.service.js';
import { VectorStoreService } from '../src/services/vector-store.service.js';
import { ChatSession } from '../src/modules/chat/session.model.js';
import { Message } from '../src/modules/chat/message.model.js';

describe('POST /api/chat/:botId/message', () => {
  let botId: string;

  beforeAll(startTestDb);
  afterAll(stopTestDb);

  beforeEach(async () => {
    await clearDb();
    vi.spyOn(EmbeddingService.prototype, 'embed').mockResolvedValue([]);
    vi.spyOn(VectorStoreService.prototype, 'searchSimilar').mockResolvedValue([]);
    generateResponse.mockReset().mockResolvedValue('Hello from the bot');
    botId = await createBot(await createAccount('bob@test.com'));
  });

  it('still answers when Redis is down', async () => {
    const res = await api()
      .post(`/api/chat/${botId}/message`)
      .send({ message: 'Hi' });

    expect(res.status).toBe(200);
    expect(res.body.data.response).toBe('Hello from the bot');
  });

  it("does not read from or write to another bot's session", async () => {
    const aliceBotId = await createBot(await createAccount('alice@test.com'));
    const aliceSession = await ChatSession.create({ botId: aliceBotId });
    await Message.create({
      sessionId: aliceSession._id,
      role: 'user',
      content: 'My order number is 12345',
    });

    await api()
      .post(`/api/chat/${botId}/message`)
      .send({ message: 'Hi', sessionId: aliceSession._id.toString() });

    const sent = generateResponse.mock.calls[0][0].messages as ChatMessage[];
    expect(sent.map((m) => m.content)).toEqual(['Hi']);
    expect(await Message.countDocuments({ sessionId: aliceSession._id })).toBe(1);
  });

  it('continues a session that belongs to the same bot', async () => {
    const session = await ChatSession.create({ botId });

    await api()
      .post(`/api/chat/${botId}/message`)
      .send({ message: 'Hi', sessionId: session._id.toString() });

    expect(await Message.countDocuments({ sessionId: session._id })).toBeGreaterThan(0);
    expect(await ChatSession.countDocuments({ botId })).toBe(1);
  });
});
