import jwt from 'jsonwebtoken';
import { User, IUser } from '../../models/user.model.js';
import { env } from '../../config/env.js';
import { AppError } from '../../middleware/error-handler.js';
import type { SignupInput, LoginInput } from './auth.schema.js';

export class AuthService {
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

  private generateToken(userId: string): string {
    return jwt.sign({ userId }, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN as any,
    });
  }
}
