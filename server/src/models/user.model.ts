import mongoose, { Schema, Document, Model } from 'mongoose';
import bcrypt from 'bcryptjs';

import type { PlanId } from '../config/plans.js';

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  password: string;

  /**
   * The account's entitlement level. Server-side only — never accept this
   * value from a client. It is set exclusively by Stripe webhooks (and
   * defaults to 'free' on signup).
   */
  plan: PlanId;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  /** Mirrors Stripe's subscription.status, e.g. active, past_due, canceled. */
  subscriptionStatus?: string;
  /** When the paid period ends. Used to keep access until the end of a cancelled period. */
  currentPeriodEnd?: Date;

  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 6,
      select: false, // Don't return password by default
    },
    plan: {
      type: String,
      enum: ['free', 'starter', 'pro'],
      default: 'free',
    },
    stripeCustomerId: {
      type: String,
      // Sparse: most users never reach checkout, and a plain unique index
      // would reject every one of them for sharing a null value.
      index: { unique: true, sparse: true },
    },
    stripeSubscriptionId: { type: String },
    subscriptionStatus: { type: String },
    currentPeriodEnd: { type: Date },
  },
  {
    timestamps: true,
  }
);

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();

  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function (
  candidatePassword: string
): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password);
};

export const User: Model<IUser> = mongoose.model<IUser>('User', userSchema);
