import mongoose, { Schema, Model } from 'mongoose';

export interface IUsage {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  /** Calendar month this record covers, as 'YYYY-MM'. */
  period: string;
  /** Assistant messages actually generated (cache hits are not counted). */
  messageCount: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Durable record of monthly usage.
 *
 * Redis holds the hot counter; this is the copy that survives a cache flush,
 * an eviction, or a Redis restart. Losing usage data means either billing
 * customers for messages they did not send or giving away messages for free,
 * so it cannot live only in a cache.
 */
const usageSchema = new Schema<IUsage>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    period: {
      type: String,
      required: true,
    },
    messageCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

// One record per user per month, and the lookup key for every read.
usageSchema.index({ userId: 1, period: 1 }, { unique: true });

export const Usage: Model<IUsage> = mongoose.model<IUsage>('Usage', usageSchema);
