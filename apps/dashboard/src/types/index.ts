// ─── User ────────────────────────────────────────
export interface User {
  _id: string;
  name: string;
  email: string;
  createdAt: string;
}

// ─── Bot ─────────────────────────────────────────
export interface WidgetConfig {
  primaryColor: string;
  title: string;
  welcomeMessage: string;
  position: 'bottom-right' | 'bottom-left';
  showBranding: boolean;
}

export interface Bot {
  _id: string;
  name: string;
  description: string;
  userId: string;
  model: 'anthropic' | 'openai' | 'gemini';
  systemPrompt: string;
  widgetConfig: WidgetConfig;
  allowedDomains: string[];
  createdAt: string;
  updatedAt: string;
}

// ─── Billing ─────────────────────────────────────
export interface BillingStatus {
  plan: {
    id: 'free' | 'starter' | 'pro';
    name: string;
    priceUsd: number;
    maxBots: number;
    maxMessagesPerMonth: number;
    maxDocumentsPerBot: number;
    canRemoveBranding: boolean;
  };
  subscriptionStatus: string | null;
  currentPeriodEnd: string | null;
  hasBillingAccount: boolean;
  billingConfigured: boolean;
  usage: {
    period: string;
    messageCount: number;
    limit: number;
    remaining: number;
    exceeded: boolean;
  };
}

// ─── Stats ───────────────────────────────────────
export interface DashboardStats {
  botCount: number;
  documentCount: number;
  sessionCount: number;
  messageCount: number;
}

// ─── Document ────────────────────────────────────
export interface Document {
  _id: string;
  botId: string;
  fileName: string;
  fileType: 'pdf' | 'text' | 'faq' | 'url';
  filePath: string;
  fileSize: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  chunkCount: number;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

// ─── Chat ────────────────────────────────────────
export interface ChatSession {
  _id: string;
  botId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  messageCount?: number;
  lastMessage?: Message;
}

export interface Message {
  _id: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface ChatResponse {
  response: string;
  sessionId: string;
  sources: Array<{
    content: string;
    similarity: number;
  }>;
}

// ─── API ─────────────────────────────────────────
export interface ApiResponse<T> {
  status: 'success' | 'error';
  data: T;
  message?: string;
}
