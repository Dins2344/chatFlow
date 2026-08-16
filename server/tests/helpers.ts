import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../src/app.js';
import { User } from '../src/models/user.model.js';
import { Bot } from '../src/modules/bots/bot.model.js';
import { DocumentModel } from '../src/modules/documents/document.model.js';
import { ChatSession } from '../src/modules/chat/session.model.js';
import { Message } from '../src/modules/chat/message.model.js';
import { Usage } from '../src/modules/usage/usage.model.js';
import { PasswordReset } from '../src/modules/auth/password-reset.model.js';

/** Connects to the shared in-memory Mongo started by tests/global-setup.ts. */
export async function startTestDb(): Promise<void> {
  const uri = process.env.MONGO_TEST_URI;
  if (!uri) {
    throw new Error(
      'MONGO_TEST_URI is unset — tests/global-setup.ts did not run'
    );
  }
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(uri);
  }
}

export async function stopTestDb(): Promise<void> {
  await mongoose.disconnect();
}

export async function clearDb(): Promise<void> {
  await Promise.all([
    User.deleteMany({}),
    Bot.deleteMany({}),
    DocumentModel.deleteMany({}),
    ChatSession.deleteMany({}),
    Message.deleteMany({}),
    Usage.deleteMany({}),
    PasswordReset.deleteMany({}),
  ]);
}

export const api = () => request(app);

export interface TestAccount {
  userId: string;
  token: string;
  email: string;
}

/** Signs up a user through the real HTTP endpoint and returns their token. */
export async function createAccount(
  email = `user${Date.now()}${Math.random().toString(36).slice(2, 7)}@test.com`
): Promise<TestAccount> {
  const res = await api()
    .post('/api/auth/signup')
    .send({ name: 'Test User', email, password: 'password123' });

  if (res.status !== 201) {
    throw new Error(`Signup failed (${res.status}): ${JSON.stringify(res.body)}`);
  }

  return {
    userId: res.body.data.user._id,
    token: res.body.data.token,
    email,
  };
}

/** Creates a bot owned by the given account, via the real endpoint. */
export async function createBot(
  account: TestAccount,
  name = 'Test Bot'
): Promise<string> {
  const res = await api()
    .post('/api/bots')
    .set('Authorization', `Bearer ${account.token}`)
    .send({ name });

  if (res.status !== 201) {
    throw new Error(`Bot create failed (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return res.body.data.bot._id;
}

/** Sets an account's plan directly, standing in for a Stripe webhook. */
export async function setPlan(
  userId: string,
  plan: 'free' | 'starter' | 'pro'
): Promise<void> {
  await User.findByIdAndUpdate(userId, { plan });
}

/** Pre-loads month-to-date usage so quota behaviour can be tested. */
export async function setUsage(userId: string, count: number): Promise<void> {
  const now = new Date();
  const period = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  await Usage.findOneAndUpdate(
    { userId, period },
    { $set: { messageCount: count } },
    { upsert: true }
  );
}
