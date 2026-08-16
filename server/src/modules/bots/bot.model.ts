import mongoose, { Schema, Model } from 'mongoose';

export interface IWidgetConfig {
  primaryColor: string;
  title: string;
  welcomeMessage: string;
  position: 'bottom-right' | 'bottom-left';
  /**
   * Whether the "Powered by ChatFlow" link shows in the widget.
   *
   * Stored per bot, but NOT trusted as stored: the public config endpoint
   * forces it true for accounts whose plan cannot remove branding. A user who
   * downgrades therefore gets the badge back automatically, without us having
   * to rewrite their bot records.
   */
  showBranding: boolean;
}

export interface IBot {
  _id: mongoose.Types.ObjectId;
  name: string;
  description: string;
  userId: mongoose.Types.ObjectId;
  model: 'anthropic' | 'openai' | 'gemini';
  systemPrompt: string;
  widgetConfig: IWidgetConfig;
  /**
   * Hostnames permitted to embed this bot's widget, e.g. ['acme.com'].
   * Empty array means "allow any origin" so a brand-new bot works in the
   * dashboard preview before the owner has configured anything.
   */
  allowedDomains: string[];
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
    showBranding: {
      type: Boolean,
      default: true,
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
      enum: ['anthropic', 'openai', 'gemini'],
      // Gemini is the default because it is the provider this deployment has a
      // working key for. Change to 'anthropic' once ANTHROPIC_API_KEY is set —
      // a default the server has no credentials for makes every new bot fail
      // on its first message.
      default: 'gemini',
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
    allowedDomains: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

export const Bot: Model<IBot> = mongoose.model<IBot>('Bot', botSchema);
