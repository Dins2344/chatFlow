import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  api,
  startTestDb,
  stopTestDb,
  clearDb,
  createAccount,
  createBot,
  setPlan,
  setUsage,
  type TestAccount,
} from './helpers.js';
import { PLANS } from '../src/config/plans.js';

/**
 * Plan limits are the difference between a business and a free service.
 *
 * These run against the real HTTP endpoints, so they also prove the limits
 * cannot be bypassed by calling the API directly rather than using the
 * dashboard — the dashboard's copy of a limit is display only.
 */
describe('plan limits', () => {
  let account: TestAccount;

  beforeAll(startTestDb);
  afterAll(stopTestDb);

  beforeEach(async () => {
    await clearDb();
    account = await createAccount();
  });

  it('a new account starts on the free plan', async () => {
    const res = await api()
      .get('/api/billing/status')
      .set('Authorization', `Bearer ${account.token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.plan.id).toBe('free');
    expect(res.body.data.plan.maxBots).toBe(PLANS.free.maxBots);
  });

  it('free accounts cannot exceed their bot allowance', async () => {
    // Free allows exactly one bot.
    await createBot(account, 'First');

    const res = await api()
      .post('/api/bots')
      .set('Authorization', `Bearer ${account.token}`)
      .send({ name: 'Second' });

    expect(res.status).toBe(402);
    expect(res.body.message).toMatch(/upgrade/i);
  });

  it('upgrading raises the bot allowance', async () => {
    await createBot(account, 'First');
    await setPlan(account.userId, 'starter');

    const res = await api()
      .post('/api/bots')
      .set('Authorization', `Bearer ${account.token}`)
      .send({ name: 'Second' });

    expect(res.status).toBe(201);
  });

  it('removing the ChatFlow badge is rejected on the free plan', async () => {
    const botId = await createBot(account);

    const res = await api()
      .patch(`/api/bots/${botId}`)
      .set('Authorization', `Bearer ${account.token}`)
      .send({ widgetConfig: { showBranding: false } });

    expect(res.status).toBe(402);
    expect(res.body.message).toMatch(/starter/i);
  });

  it('paid plans may remove the badge', async () => {
    const botId = await createBot(account);
    await setPlan(account.userId, 'starter');

    const res = await api()
      .patch(`/api/bots/${botId}`)
      .set('Authorization', `Bearer ${account.token}`)
      .send({ widgetConfig: { showBranding: false } });

    expect(res.status).toBe(200);
  });

  it('the public widget config forces branding back on after a downgrade', async () => {
    // The scenario that makes read-time enforcement necessary: a paying
    // customer removes the badge, then cancels. Nothing rewrites their bot
    // record, so a stored `false` must not survive the downgrade.
    const botId = await createBot(account);
    await setPlan(account.userId, 'pro');

    await api()
      .patch(`/api/bots/${botId}`)
      .set('Authorization', `Bearer ${account.token}`)
      .send({ widgetConfig: { showBranding: false } });

    let config = await api().get(`/api/widget/${botId}/config`);
    expect(config.body.data.widgetConfig.showBranding).toBe(false);

    await setPlan(account.userId, 'free');

    config = await api().get(`/api/widget/${botId}/config`);
    expect(config.body.data.widgetConfig.showBranding).toBe(true);
  });

  it('an over-quota account cannot generate more messages', async () => {
    const botId = await createBot(account);
    await setUsage(account.userId, PLANS.free.maxMessagesPerMonth);

    const res = await api()
      .post(`/api/chat/${botId}/message`)
      .send({ message: 'Hello?' });

    // 402, and crucially NOT a 200 that would have called the LLM.
    expect(res.status).toBe(402);
  });

  it('an account with quota left is not blocked by the quota gate', async () => {
    const botId = await createBot(account);
    await setUsage(account.userId, 1);

    const res = await api()
      .post(`/api/chat/${botId}/message`)
      .send({ message: 'Hello?' });

    // It will fail later (no OpenAI, no pgvector in tests) but must NOT be
    // rejected by the quota gate — that is the distinction under test.
    expect(res.status).not.toBe(402);
  });

  it('the public plans endpoint matches the enforced config', async () => {
    const res = await api().get('/api/billing/plans');

    expect(res.status).toBe(200);
    const advertised = res.body.data.plans;
    expect(advertised).toHaveLength(3);

    // The pricing page must never promise a limit the server won't honour.
    for (const plan of advertised) {
      const enforced = PLANS[plan.id as keyof typeof PLANS];
      expect(plan.maxBots).toBe(enforced.maxBots);
      expect(plan.maxMessagesPerMonth).toBe(enforced.maxMessagesPerMonth);
      expect(plan.maxDocumentsPerBot).toBe(enforced.maxDocumentsPerBot);
    }
  });
});
