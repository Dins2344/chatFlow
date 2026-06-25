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
}

export interface Bot {
  _id: string;
  name: string;
  description: string;
  userId: string;
  model: 'openai' | 'gemini';
  systemPrompt: string;
  widgetConfig: WidgetConfig;
  createdAt: string;
  updatedAt: string;
}

// ─── Document ────────────────────────────────────
export interface Document {
  _id: string;
  botId: string;
  fileName: string;
  fileType: 'pdf' | 'text' | 'faq';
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
