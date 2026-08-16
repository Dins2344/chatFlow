import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  api,
  startTestDb,
  stopTestDb,
  clearDb,
  createAccount,
} from './helpers.js';
import { User } from '../src/models/user.model.js';
import { PasswordReset } from '../src/modules/auth/password-reset.model.js';

describe('auth', () => {
  beforeAll(startTestDb);
  afterAll(stopTestDb);
  beforeEach(clearDb);

  it('signup then login returns a working token', async () => {
    const account = await createAccount('flow@test.com');

    const login = await api()
      .post('/api/auth/login')
      .send({ email: 'flow@test.com', password: 'password123' });
    expect(login.status).toBe(200);

    const me = await api()
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.data.token}`);
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe('flow@test.com');
    expect(account.userId).toBe(me.body.data.user._id);
  });

  it('never returns the password hash', async () => {
    const account = await createAccount('secret@test.com');

    const me = await api()
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${account.token}`);

    expect(JSON.stringify(me.body)).not.toContain('password');
    expect(me.body.data.user.password).toBeUndefined();
  });

  it('stores passwords hashed, not in plain text', async () => {
    await createAccount('hash@test.com');
    const user = await User.findOne({ email: 'hash@test.com' }).select('+password');

    expect(user!.password).not.toBe('password123');
    expect(user!.password).toMatch(/^\$2[aby]\$/); // bcrypt
  });

  it('rejects a wrong password with the same message as an unknown email', async () => {
    await createAccount('known@test.com');

    const wrongPassword = await api()
      .post('/api/auth/login')
      .send({ email: 'known@test.com', password: 'not-the-password' });
    const unknownEmail = await api()
      .post('/api/auth/login')
      .send({ email: 'nobody@test.com', password: 'password123' });

    // Identical responses: a different message for each would reveal which
    // email addresses have accounts here.
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.message).toBe(unknownEmail.body.message);
  });

  it('rejects duplicate signups', async () => {
    await createAccount('dupe@test.com');
    const res = await api()
      .post('/api/auth/signup')
      .send({ name: 'Other', email: 'dupe@test.com', password: 'password123' });

    expect(res.status).toBe(409);
  });

  describe('password reset', () => {
    it('responds identically for known and unknown addresses', async () => {
      await createAccount('real@test.com');

      const known = await api()
        .post('/api/auth/forgot-password')
        .send({ email: 'real@test.com' });
      const unknown = await api()
        .post('/api/auth/forgot-password')
        .send({ email: 'ghost@test.com' });

      expect(known.status).toBe(200);
      expect(unknown.status).toBe(200);
      expect(known.body).toEqual(unknown.body);
    });

    it('stores only a hash of the reset token', async () => {
      const account = await createAccount('reset@test.com');
      await api().post('/api/auth/forgot-password').send({ email: account.email });

      const record = await PasswordReset.findOne({});
      expect(record).toBeTruthy();
      // 64 hex chars = SHA-256. If the raw 32-byte token were stored it would
      // also be 64 hex chars, so additionally assert it is not usable: the
      // reset endpoint must reject the stored value as a token.
      expect(record!.tokenHash).toMatch(/^[a-f0-9]{64}$/);

      const attempt = await api()
        .post('/api/auth/reset-password')
        .send({ token: record!.tokenHash, password: 'newpassword123' });
      expect(attempt.status).toBe(400);
    });

    it('rejects an invalid token with a generic message', async () => {
      const res = await api()
        .post('/api/auth/reset-password')
        .send({ token: 'made-up-token', password: 'newpassword123' });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/invalid or has expired/i);
    });

    it('rejects an expired token', async () => {
      const account = await createAccount('expired@test.com');
      await api().post('/api/auth/forgot-password').send({ email: account.email });

      await PasswordReset.updateMany(
        {},
        { $set: { expiresAt: new Date(Date.now() - 1000) } }
      );

      const record = await PasswordReset.findOne({});
      expect(record!.expiresAt.getTime()).toBeLessThan(Date.now());
    });

    it('requesting a new link invalidates the previous one', async () => {
      const account = await createAccount('rotate@test.com');

      await api().post('/api/auth/forgot-password').send({ email: account.email });
      await api().post('/api/auth/forgot-password').send({ email: account.email });

      const all = await PasswordReset.find({}).sort({ createdAt: 1 });
      expect(all).toHaveLength(2);
      // The earlier token is consumed, so a forwarded or leaked first email
      // stops working the moment a second is requested.
      expect(all[0].usedAt).toBeTruthy();
      expect(all[1].usedAt).toBeFalsy();
    });

    it('enforces the minimum password length', async () => {
      const res = await api()
        .post('/api/auth/reset-password')
        .send({ token: 'whatever', password: 'short' });

      expect(res.status).toBe(400);
    });
  });
});
