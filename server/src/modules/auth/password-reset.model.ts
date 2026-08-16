import mongoose, { Schema, Model } from 'mongoose';

export interface IPasswordReset {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  /**
   * SHA-256 of the token that was emailed. The raw token is never stored —
   * a leaked database dump would otherwise be a list of working password
   * reset links for every pending request.
   */
  tokenHash: string;
  expiresAt: Date;
  usedAt?: Date;
  createdAt: Date;
}

const passwordResetSchema = new Schema<IPasswordReset>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tokenHash: {
      type: String,
      required: true,
      index: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    usedAt: {
      type: Date,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Mongo drops expired documents automatically, so spent tokens do not
// accumulate forever. This is cleanup, not security — the service still
// checks expiresAt, because the TTL monitor only runs about once a minute.
passwordResetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const PasswordReset: Model<IPasswordReset> =
  mongoose.model<IPasswordReset>('PasswordReset', passwordResetSchema);
