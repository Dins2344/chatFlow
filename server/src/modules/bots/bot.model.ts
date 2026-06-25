import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWidgetConfig {
  primaryColor: string;
  title: string;
  welcomeMessage: string;
  position: 'bottom-right' | 'bottom-left';
}

export interface IBot {
  _id: mongoose.Types.ObjectId;
  name: string;
  description: string;
  userId: mongoose.Types.ObjectId;
  model: 'openai' | 'gemini';
  systemPrompt: string;
  widgetConfig: IWidgetConfig;
  createdAt: Date;
  updatedAt: Date;
}

const widgetConfigSchema = new Schema<IWidgetConfig>(
  {
    primaryColor: { type: String, default: '#6366f1' },
    title: { type: String, default: 'Chat with us' },
    welcomeMessage: {
      type: String,
      default: 'Hi! 👋 How can I help you today?',
    },
    position: {
      type: String,
      enum: ['bottom-right', 'bottom-left'],
      default: 'bottom-right',
    },
  },
  { _id: false }
);

const botSchema = new Schema<IBot>(
  {
    name: {
      type: String,
      required: [true, 'Bot name is required'],
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      default: '',
      maxlength: 500,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    model: {
      type: String,
      enum: ['openai', 'gemini'],
      default: 'openai',
    },
    systemPrompt: {
      type: String,
      default:
        'You are a helpful assistant. Answer questions based only on the provided context. If you don\'t know the answer, say so honestly.',
    },
    widgetConfig: {
      type: widgetConfigSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
  }
);

export const Bot: Model<IBot> = mongoose.model<IBot>('Bot', botSchema);
