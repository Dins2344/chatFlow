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
import { Bot } from '../src/modules/bots/bot.model.js';

describe('answering models', () => {
  let account: TestAccount;
  const auth = () => ({ Authorization: `Bearer ${account.token}` });

  beforeAll(startTestDb);
  afterAll(stopTestDb);
  beforeEach(async () => {
    await clearDb();
    account = await createAccount();
  });

  it('new bots answer with Claude', async () => {
    const bot = await Bot.findById(await createBot(account));
    expect(bot?.model).toBe('anthropic');
  });

  it('lists the other models as coming soon', async () => {
    const res = await api().get('/api/bots/providers').set(auth());
    const soon = res.body.data.providers.map(
      (p: { id: string; comingSoon: boolean }) => [p.id, p.comingSoon]
    );
    expect(Object.fromEntries(soon)).toEqual({
      anthropic: false,
      openai: true,
      gemini: true,
    });
  });

  // tests/setup.ts sets OPENAI_API_KEY: a key alone must not unlock the model.
  it('refuses a coming-soon model on create and update', async () => {
    const created = await api()
      .post('/api/bots')
      .set(auth())
      .send({ name: 'Bot', model: 'openai' });
    expect(created.status).toBe(400);
    expect(created.body.message).toMatch(/coming soon/i);

    const botId = await createBot(account);
    const updated = await api()
      .patch(`/api/bots/${botId}`)
      .set(auth())
      .send({ model: 'openai' });
    expect(updated.status).toBe(400);
  });

  it('still lets an existing bot on a coming-soon model be edited', async () => {
    const botId = await createBot(account);
    await Bot.findByIdAndUpdate(botId, { model: 'gemini' });

    const res = await api()
      .patch(`/api/bots/${botId}`)
      .set(auth())
      .send({ name: 'Renamed' });
    expect(res.status).toBe(200);
    expect(res.body.data.bot.model).toBe('gemini');
  });
});
