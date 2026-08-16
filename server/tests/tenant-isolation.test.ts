import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  api,
  startTestDb,
  stopTestDb,
  clearDb,
  createAccount,
  createBot,
  type TestAccount,
} from './helpers.js';
import { ChatSession } from '../src/modules/chat/session.model.js';
import { Message } from '../src/modules/chat/message.model.js';

/**
 * The regression suite for the cross-tenant leak.
 *
 * The original bug: getSessions and getSessionMessages queried by botId with
 * no ownership check. Bot IDs are public — they appear in the embed snippet on
 * every customer's website — so any logged-in user could read every other
 * customer's conversation transcripts, which contain end-user PII.
 *
 * If any test in this file starts failing, stop and fix it before shipping.
 */
describe('tenant isolation', () => {
  let alice: TestAccount;
  let bob: TestAccount;
  let aliceBotId: string;
  let aliceSessionId: string;

  beforeAll(startTestDb);
  afterAll(stopTestDb);

  beforeEach(async () => {
    await clearDb();
    alice = await createAccount('alice@test.com');
    bob = await createAccount('bob@test.com');
    aliceBotId = await createBot(alice, "Alice's Bot");

    // A conversation belonging to Alice, with PII-ish content.
    const session = await ChatSession.create({ botId: aliceBotId });
    aliceSessionId = session._id.toString();
    await Message.create({
      sessionId: session._id,
      role: 'user',
      content: 'My order number is 12345 and my email is customer@example.com',
    });
  });

  it("Bob cannot list sessions for Alice's bot", async () => {
    const res = await api()
      .get(`/api/chat/${aliceBotId}/sessions`)
      .set('Authorization', `Bearer ${bob.token}`);

    expect(res.status).toBe(404);
    expect(JSON.stringify(res.body)).not.toContain('customer@example.com');
  });

  it("Bob cannot read messages in Alice's session", async () => {
    const res = await api()
      .get(`/api/chat/sessions/${aliceSessionId}/messages`)
      .set('Authorization', `Bearer ${bob.token}`);

    expect(res.status).toBe(404);
    expect(JSON.stringify(res.body)).not.toContain('order number is 12345');
  });

  it('Alice CAN read her own sessions and messages', async () => {
    const sessions = await api()
      .get(`/api/chat/${aliceBotId}/sessions`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(sessions.status).toBe(200);
    expect(sessions.body.data.sessions).toHaveLength(1);

    const messages = await api()
      .get(`/api/chat/sessions/${aliceSessionId}/messages`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(messages.status).toBe(200);
    expect(messages.body.data.messages[0].content).toContain('12345');
  });

  it("Bob cannot read, update, or delete Alice's bot", async () => {
    const auth = { Authorization: `Bearer ${bob.token}` };

    const read = await api().get(`/api/bots/${aliceBotId}`).set(auth);
    expect(read.status).toBe(404);

    const update = await api()
      .patch(`/api/bots/${aliceBotId}`)
      .set(auth)
      .send({ name: 'Hijacked' });
    expect(update.status).toBe(404);

    const remove = await api().delete(`/api/bots/${aliceBotId}`).set(auth);
    expect(remove.status).toBe(404);
  });

  it("Bob's bot list does not include Alice's bots", async () => {
    const res = await api()
      .get('/api/bots')
      .set('Authorization', `Bearer ${bob.token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.bots).toHaveLength(0);
  });

  it('unauthenticated requests are rejected', async () => {
    expect((await api().get('/api/bots')).status).toBe(401);
    expect((await api().get(`/api/chat/${aliceBotId}/sessions`)).status).toBe(401);
    expect((await api().get('/api/stats')).status).toBe(401);
    expect((await api().get('/api/billing/status')).status).toBe(401);
  });

  it('returns 404 rather than 403, so it does not confirm the bot exists', async () => {
    // 403 would tell an attacker "this ID is real, you just lack access",
    // which turns bot IDs into a discoverable map of other tenants.
    const res = await api()
      .get(`/api/bots/${aliceBotId}`)
      .set('Authorization', `Bearer ${bob.token}`);

    expect(res.status).toBe(404);
    expect(res.status).not.toBe(403);
  });
});
