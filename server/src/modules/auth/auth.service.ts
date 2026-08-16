import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { User, IUser } from '../../models/user.model.js';
import { PasswordReset } from './password-reset.model.js';
import { EmailService } from '../../services/email.service.js';
import { env } from '../../config/env.js';
import { AppError } from '../../middleware/error-handler.js';
import { createLogger } from '../../utils/logger.js';
import type { SignupInput, LoginInput } from './auth.schema.js';

const logger = createLogger('AuthService');

/** Reset links are valid for one hour. */
const RESET_TTL_MS = 60 * 60 * 1000;

/** Tokens are looked up by hash, so this must be deterministic (not bcrypt). */
function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export class AuthService {
  private emailService = new EmailService();
  async signup(input: SignupInput): Promise<{ user: Partial<IUser>; token: string }> {
    // Check if user exists
    const existingUser = await User.findOne({ email: input.email });
    if (existingUser) {
      throw new AppError('Email already registered', 409);
    }

    // Create user
    const user = await User.create({
      name: input.name,
      email: input.email,
      password: input.password,
    });

    // Generate JWT
    const token = this.generateToken(user._id.toString());

    // Fire and forget: a mail provider outage must not fail the signup.
    this.emailService.sendWelcome(user.email, user.name).catch((error) => {
      logger.error(`Welcome email failed for ${user.email}: ${error.message}`);
    });

    return {
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
      token,
    };
  }

  async login(input: LoginInput): Promise<{ user: Partial<IUser>; token: string }> {
    // Find user with password field
    const user = await User.findOne({ email: input.email }).select('+password');
    if (!user) {
      throw new AppError('Invalid email or password', 401);
    }

    // Verify password
    const isPasswordValid = await user.comparePassword(input.password);
    if (!isPasswordValid) {
      throw new AppError('Invalid email or password', 401);
    }

    // Generate JWT
    const token = this.generateToken(user._id.toString());

    return {
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
      token,
    };
  }

  async getProfile(userId: string): Promise<Partial<IUser> | null> {
    const user = await User.findById(userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }
    return {
      _id: user._id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
    };
  }

  /**
   * Starts a password reset.
   *
   * Always resolves successfully, even when the email is unknown. Returning
   * "no such account" would turn this endpoint into a membership oracle that
   * anyone could use to enumerate which email addresses have accounts here.
   * The caller sends the same response either way.
   */
  async requestPasswordReset(email: string): Promise<void> {
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      logger.info(`Password reset requested for unknown address ${email}`);
      return;
    }

    // Invalidate any outstanding tokens: requesting a new link should make
    // the old one dead, so a forwarded or leaked earlier email stops working.
    await PasswordReset.updateMany(
      { userId: user._id, usedAt: { $exists: false } },
      { $set: { usedAt: new Date() } }
    );

    // 32 random bytes. The raw value goes in the email; only its hash is
    // stored, so the database never holds a usable reset link.
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawToken);

    await PasswordReset.create({
      userId: user._id,
      tokenHash,
      expiresAt: new Date(Date.now() + RESET_TTL_MS),
    });

    const resetUrl = `${env.APP_URL}/reset-password?token=${rawToken}`;

    try {
      await this.emailService.sendPasswordReset(user.email, resetUrl);
    } catch (error) {
      // Do not surface the failure: it would leak that the address exists.
      logger.error(
        `Failed sending reset email to ${user.email}: ${(error as Error).message}`
      );
    }
  }

  /** Completes a reset, consuming the token. */
  async resetPassword(rawToken: string, newPassword: string): Promise<void> {
    const record = await PasswordReset.findOne({
      tokenHash: hashToken(rawToken),
    });

    // One message for every failure mode — expired, already used, never
    // existed. Distinguishing them tells an attacker which guesses were close.
    const invalid = new AppError(
      'That reset link is invalid or has expired. Please request a new one.',
      400
    );

    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      throw invalid;
    }

    const user = await User.findById(record.userId).select('+password');
    if (!user) {
      throw invalid;
    }

    // Assign and save (rather than updateOne) so the schema's pre-save hook
    // hashes the password. A direct update would store it in plain text.
    user.password = newPassword;
    await user.save();

    record.usedAt = new Date();
    await record.save();

    logger.info(`Password reset completed for ${user.email}`);
  }

  private generateToken(userId: string): string {
    return jwt.sign({ userId }, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN as any,
    });
  }
}
