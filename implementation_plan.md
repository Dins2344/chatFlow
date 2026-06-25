# ChatFlow AI — MVP Implementation Plan

> **Goal**: Build a production-grade, open-source RAG chatbot platform where users can sign up, create a chatbot, upload PDFs, chat with their documents, and embed a widget on any website.

## Scope (MVP)

```
Authentication → Create Bot → Upload PDF → Chat with PDF → Embed Widget
```

Everything else (analytics, billing, multi-tenancy, WhatsApp, website crawler) is **Phase 2+** and intentionally excluded from this plan.

---

## User Review Required

> [!IMPORTANT]
> **AI Provider API Keys**: The MVP requires at least one AI provider API key (OpenAI or Google Gemini). Both are supported via a pluggable provider abstraction. Which provider do you want as the primary default?

> [!IMPORTANT]
> **TailwindCSS Version**: Your plan specifies TailwindCSS for the dashboard. I'll use **TailwindCSS v4** (the latest) unless you prefer v3. Please confirm.

> [!WARNING]
> **PostgreSQL + pgvector**: The vector store requires a running PostgreSQL instance with the `pgvector` extension. For local dev, we'll use Docker Compose to spin this up automatically. Make sure Docker Desktop is installed.

> [!IMPORTANT]
> **File Storage**: For the MVP, uploaded PDFs will be stored on the **local filesystem** (`uploads/` directory). S3 integration is deferred to Phase 2 (AWS deployment). Is this acceptable?

## Open Questions

1. **Default AI model**: Should the default chat model be `gpt-4o-mini` (cheaper, faster) or `gpt-4o` (more capable)?
2. **Embedding dimensions**: Use 1536 (OpenAI default) or reduce to 512/1024 for cost savings?
3. **Rate limiting**: For MVP, should we implement basic rate limiting via Redis, or defer to Phase 2?
4. **Organization model**: Should we include the `organizations` collection now (with a default org per user), or keep it user-only for MVP simplicity?

---

## High-Level Architecture

```mermaid
graph TB
    subgraph "Frontend (Vite + React)"
        Dashboard["Admin Dashboard<br/>React + TailwindCSS"]
        Widget["Chat Widget<br/>@chatflow/widget"]
    end

    subgraph "Backend (Express + TypeScript)"
        Gateway["API Gateway<br/>Express"]
        AuthMod["Auth Module"]
        BotMod["Bot Module"]
        DocMod["Document Module"]
        ChatMod["Chat Module"]
        WidgetMod["Widget Module"]
    end

    subgraph "Data Layer"
        Mongo[(MongoDB)]
        PG[(PostgreSQL<br/>+ pgvector)]
        Redis[(Redis)]
        FS["Local FS<br/>(PDF uploads)"]
    end

    subgraph "AI Layer"
        Provider["AI Provider<br/>(OpenAI / Gemini)"]
    end

    Dashboard --> Gateway
    Widget --> Gateway
    Gateway --> AuthMod
    Gateway --> BotMod
    Gateway --> DocMod
    Gateway --> ChatMod
    Gateway --> WidgetMod
    AuthMod --> Mongo
    BotMod --> Mongo
    DocMod --> Mongo
    DocMod --> PG
    DocMod --> FS
    ChatMod --> Mongo
    ChatMod --> PG
    ChatMod --> Redis
    ChatMod --> Provider
```

---

## Project Structure (Monorepo)

```
chatFlow/
├── apps/
│   └── dashboard/                 # Vite + React + TailwindCSS
│       ├── public/
│       ├── src/
│       │   ├── assets/
│       │   ├── components/
│       │   │   ├── ui/            # Reusable UI components
│       │   │   ├── layout/        # AppLayout, Sidebar, Header
│       │   │   ├── auth/          # LoginForm, SignupForm
│       │   │   ├── bots/          # BotCard, BotForm, BotList
│       │   │   ├── documents/     # FileUpload, DocumentList
│       │   │   ├── chat/          # ChatWindow, MessageBubble
│       │   │   └── widget/        # WidgetConfig, EmbedCode
│       │   ├── hooks/             # Custom React hooks
│       │   ├── lib/               # API client, utils
│       │   ├── pages/             # Route pages
│       │   ├── stores/            # State management (Zustand)
│       │   ├── types/             # TypeScript types
│       │   ├── App.tsx
│       │   ├── main.tsx
│       │   └── index.css
│       ├── index.html
│       ├── tailwind.config.ts
│       ├── vite.config.ts
│       ├── tsconfig.json
│       └── package.json
│
├── packages/
│   └── widget/                    # @chatflow/widget — embeddable chat
│       ├── src/
│       │   ├── components/
│       │   │   ├── ChatWidget.tsx
│       │   │   ├── ChatBubble.tsx
│       │   │   ├── MessageList.tsx
│       │   │   └── InputBar.tsx
│       │   ├── hooks/
│       │   ├── styles/
│       │   │   └── widget.css
│       │   ├── types.ts
│       │   ├── index.tsx          # Entry point
│       │   └── embed.ts           # Auto-init script
│       ├── vite.config.ts         # Library mode build
│       ├── tsconfig.json
│       └── package.json
│
├── server/                        # Express + TypeScript backend
│   ├── src/
│   │   ├── config/
│   │   │   ├── database.ts        # MongoDB connection
│   │   │   ├── redis.ts           # Redis connection
│   │   │   ├── pgvector.ts        # PostgreSQL + pgvector
│   │   │   └── env.ts             # Environment validation (Zod)
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   │   ├── auth.controller.ts
│   │   │   │   ├── auth.service.ts
│   │   │   │   ├── auth.routes.ts
│   │   │   │   ├── auth.schema.ts     # Zod validation
│   │   │   │   └── auth.middleware.ts
│   │   │   ├── bots/
│   │   │   │   ├── bot.controller.ts
│   │   │   │   ├── bot.service.ts
│   │   │   │   ├── bot.routes.ts
│   │   │   │   ├── bot.schema.ts
│   │   │   │   └── bot.model.ts       # Mongoose model
│   │   │   ├── documents/
│   │   │   │   ├── document.controller.ts
│   │   │   │   ├── document.service.ts
│   │   │   │   ├── document.routes.ts
│   │   │   │   ├── document.schema.ts
│   │   │   │   ├── document.model.ts
│   │   │   │   └── ingestion.service.ts  # PDF → chunks → embeddings
│   │   │   ├── chat/
│   │   │   │   ├── chat.controller.ts
│   │   │   │   ├── chat.service.ts
│   │   │   │   ├── chat.routes.ts
│   │   │   │   ├── chat.schema.ts
│   │   │   │   ├── session.model.ts
│   │   │   │   └── message.model.ts
│   │   │   └── widget/
│   │   │       ├── widget.controller.ts
│   │   │       ├── widget.service.ts
│   │   │       └── widget.routes.ts
│   │   ├── providers/
│   │   │   ├── ai-provider.interface.ts  # Pluggable AI interface
│   │   │   ├── openai.provider.ts
│   │   │   ├── gemini.provider.ts
│   │   │   └── provider.factory.ts
│   │   ├── services/
│   │   │   ├── embedding.service.ts      # Generate embeddings
│   │   │   └── vector-store.service.ts   # pgvector operations
│   │   ├── middleware/
│   │   │   ├── error-handler.ts
│   │   │   ├── validate.ts               # Zod middleware
│   │   │   ├── rate-limiter.ts
│   │   │   └── cors.ts
│   │   ├── models/
│   │   │   └── user.model.ts
│   │   ├── utils/
│   │   │   ├── chunker.ts               # Text chunking logic
│   │   │   ├── pdf-parser.ts            # PDF text extraction
│   │   │   └── logger.ts
│   │   ├── app.ts                       # Express app setup
│   │   └── server.ts                    # Entry point
│   ├── uploads/                         # PDF file storage (gitignored)
│   ├── tsconfig.json
│   ├── nodemon.json
│   └── package.json
│
├── docker-compose.yml                   # MongoDB, PostgreSQL, Redis
├── .env.example
├── .gitignore
├── pnpm-workspace.yaml
├── package.json                         # Root workspace config
├── turbo.json                           # Build orchestration
└── README.md
```

---

## Proposed Changes

### Phase 1: Project Scaffolding & Infrastructure

Set up the monorepo, Docker services, and shared configuration.

---

#### [NEW] [pnpm-workspace.yaml](file:///d:/projects/chatFlow/pnpm-workspace.yaml)
Define workspace packages:
```yaml
packages:
  - "apps/*"
  - "packages/*"
  - "server"
```

#### [NEW] [package.json](file:///d:/projects/chatFlow/package.json)
Root workspace package with scripts: `dev`, `build`, `lint` using Turborepo.

#### [NEW] [turbo.json](file:///d:/projects/chatFlow/turbo.json)
Build pipeline configuration — `build` depends on `^build`, `dev` is persistent + no cache.

#### [NEW] [docker-compose.yml](file:///d:/projects/chatFlow/docker-compose.yml)
Three services:
- **MongoDB** (port 27017) — main database
- **PostgreSQL 16 + pgvector** (port 5432) — vector store, auto-creates extension
- **Redis 7** (port 6379) — caching

#### [NEW] [.env.example](file:///d:/projects/chatFlow/.env.example)
Template for all env vars: DB URIs, JWT secret, OpenAI/Gemini keys, Redis URL, etc.

#### [NEW] [.gitignore](file:///d:/projects/chatFlow/.gitignore)
Comprehensive ignore for node_modules, dist, uploads, .env, IDE configs.

---

### Phase 2: Backend — Core Setup & Auth

Express server foundation with JWT authentication.

---

#### [NEW] [server/package.json](file:///d:/projects/chatFlow/server/package.json)
Dependencies:
- `express`, `mongoose`, `pg`, `pgvector`, `ioredis`
- `bcryptjs`, `jsonwebtoken`, `zod`, `multer`, `pdf-parse`
- `openai`, `@google/generative-ai`
- `cors`, `helmet`, `morgan`, `dotenv`
- Dev: `typescript`, `tsx`, `nodemon`, `@types/*`

#### [NEW] [server/tsconfig.json](file:///d:/projects/chatFlow/server/tsconfig.json)
Strict TypeScript config targeting ES2022, module NodeNext, paths aliasing `@/` → `src/`.

#### [NEW] [server/src/config/env.ts](file:///d:/projects/chatFlow/server/src/config/env.ts)
Zod-validated environment variables. Fails fast on startup if any required variable is missing:
```typescript
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']),
  PORT: z.coerce.number().default(4000),
  MONGODB_URI: z.string(),
  JWT_SECRET: z.string(),
  JWT_EXPIRES_IN: z.string().default('7d'),
  OPENAI_API_KEY: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  PG_CONNECTION_STRING: z.string(),
});
```

#### [NEW] [server/src/config/database.ts](file:///d:/projects/chatFlow/server/src/config/database.ts)
Mongoose connection with retry logic and event logging.

#### [NEW] [server/src/config/redis.ts](file:///d:/projects/chatFlow/server/src/config/redis.ts)
ioredis client singleton with connection event handling.

#### [NEW] [server/src/config/pgvector.ts](file:///d:/projects/chatFlow/server/src/config/pgvector.ts)
PostgreSQL pool with `pgvector` type registration. Auto-creates the `embeddings` table:
```sql
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE IF NOT EXISTS embeddings (
  id BIGSERIAL PRIMARY KEY,
  document_id VARCHAR(24) NOT NULL,
  bot_id VARCHAR(24) NOT NULL,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  embedding vector(1536),
  metadata JSONB DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS embeddings_hnsw_idx
  ON embeddings USING hnsw (embedding vector_cosine_ops);
```

#### [NEW] [server/src/models/user.model.ts](file:///d:/projects/chatFlow/server/src/models/user.model.ts)
Mongoose schema for `users`:
```typescript
interface IUser {
  _id: ObjectId;
  name: string;
  email: string;
  password: string;        // bcrypt hashed
  createdAt: Date;
  updatedAt: Date;
}
```
Pre-save hook for password hashing. Instance method `comparePassword()`.

#### [NEW] [server/src/modules/auth/](file:///d:/projects/chatFlow/server/src/modules/auth/)
- **auth.schema.ts**: Zod schemas for `signup` (name, email, password) and `login` (email, password)
- **auth.service.ts**: `signup()` — creates user, returns JWT. `login()` — validates credentials, returns JWT
- **auth.controller.ts**: Request/response handling, calls service
- **auth.routes.ts**: `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me`
- **auth.middleware.ts**: JWT verification middleware, attaches `req.user`

#### [NEW] [server/src/middleware/](file:///d:/projects/chatFlow/server/src/middleware/)
- **error-handler.ts**: Centralized error handling with custom `AppError` class
- **validate.ts**: Generic Zod validation middleware for body/params/query
- **cors.ts**: CORS configuration allowing dashboard + widget origins

#### [NEW] [server/src/app.ts](file:///d:/projects/chatFlow/server/src/app.ts)
Express app assembly: middleware stack → route mounting → error handler.

#### [NEW] [server/src/server.ts](file:///d:/projects/chatFlow/server/src/server.ts)
Entry point: validate env → connect DB → connect Redis → init pgvector → start server.

---

### Phase 3: Backend — Bot & Document Management

CRUD for bots and document upload/ingestion pipeline.

---

#### [NEW] [server/src/modules/bots/bot.model.ts](file:///d:/projects/chatFlow/server/src/modules/bots/bot.model.ts)
```typescript
interface IBot {
  _id: ObjectId;
  name: string;
  description?: string;
  userId: ObjectId;
  model: 'openai' | 'gemini';
  systemPrompt: string;       // Default system instructions
  widgetConfig: {
    primaryColor: string;
    title: string;
    welcomeMessage: string;
    position: 'bottom-right' | 'bottom-left';
  };
  createdAt: Date;
  updatedAt: Date;
}
```

#### [NEW] [server/src/modules/bots/](file:///d:/projects/chatFlow/server/src/modules/bots/)
- **bot.schema.ts**: Zod validation for create/update
- **bot.service.ts**: CRUD operations scoped to `userId`
- **bot.controller.ts**: REST handlers
- **bot.routes.ts**: `POST /api/bots`, `GET /api/bots`, `GET /api/bots/:id`, `PATCH /api/bots/:id`, `DELETE /api/bots/:id`

#### [NEW] [server/src/modules/documents/document.model.ts](file:///d:/projects/chatFlow/server/src/modules/documents/document.model.ts)
```typescript
interface IDocument {
  _id: ObjectId;
  botId: ObjectId;
  fileName: string;
  fileType: 'pdf' | 'text' | 'faq';
  filePath: string;           // Local path
  fileSize: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  chunkCount: number;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}
```

#### [NEW] [server/src/modules/documents/](file:///d:/projects/chatFlow/server/src/modules/documents/)
- **document.routes.ts**: `POST /api/bots/:botId/documents` (multipart upload), `GET /api/bots/:botId/documents`, `DELETE /api/bots/:botId/documents/:id`
- **document.controller.ts**: Handles file upload via `multer`, triggers async ingestion
- **document.service.ts**: Save document record, manage lifecycle
- **ingestion.service.ts**: The core pipeline:
  1. Extract text from PDF using `pdf-parse`
  2. Split into chunks (500 tokens, 50 overlap) using `RecursiveCharacterTextSplitter`
  3. Generate embeddings via the configured AI provider
  4. Store chunks + embeddings in pgvector
  5. Update document status to `completed`

#### [NEW] [server/src/utils/pdf-parser.ts](file:///d:/projects/chatFlow/server/src/utils/pdf-parser.ts)
Wrapper around `pdf-parse` that extracts text and returns `{ text, pages, info }`.

#### [NEW] [server/src/utils/chunker.ts](file:///d:/projects/chatFlow/server/src/utils/chunker.ts)
`RecursiveCharacterTextSplitter` implementation with configurable `chunkSize` (default 500) and `chunkOverlap` (default 50). Splits on `\n\n` → `\n` → `. ` → ` ` hierarchy.

---

### Phase 4: Backend — AI Providers & Vector Store

Pluggable AI provider system and vector search.

---

#### [NEW] [server/src/providers/ai-provider.interface.ts](file:///d:/projects/chatFlow/server/src/providers/ai-provider.interface.ts)
```typescript
interface AIProvider {
  generateEmbedding(text: string): Promise<number[]>;
  generateEmbeddings(texts: string[]): Promise<number[][]>;
  generateResponse(params: {
    systemPrompt: string;
    messages: ChatMessage[];
    context: string;         // Retrieved chunks
  }): Promise<string>;
}
```

#### [NEW] [server/src/providers/openai.provider.ts](file:///d:/projects/chatFlow/server/src/providers/openai.provider.ts)
OpenAI implementation using `openai` SDK:
- Embeddings: `text-embedding-3-small` (1536 dimensions)
- Chat: `gpt-4o-mini` (default) with streaming support

#### [NEW] [server/src/providers/gemini.provider.ts](file:///d:/projects/chatFlow/server/src/providers/gemini.provider.ts)
Google Gemini implementation using `@google/generative-ai`:
- Embeddings: `text-embedding-004`
- Chat: `gemini-2.0-flash`

#### [NEW] [server/src/providers/provider.factory.ts](file:///d:/projects/chatFlow/server/src/providers/provider.factory.ts)
Factory function that returns the correct provider based on bot configuration.

#### [NEW] [server/src/services/embedding.service.ts](file:///d:/projects/chatFlow/server/src/services/embedding.service.ts)
Batch embedding generation with rate limit handling and retry logic.

#### [NEW] [server/src/services/vector-store.service.ts](file:///d:/projects/chatFlow/server/src/services/vector-store.service.ts)
pgvector operations:
- `storeEmbeddings(documentId, botId, chunks[])`
- `searchSimilar(botId, queryEmbedding, topK=5)` — cosine similarity search
- `deleteByDocument(documentId)` — cleanup on document deletion
- `deleteByBot(botId)` — cleanup on bot deletion

---

### Phase 5: Backend — Chat & Widget API

The RAG chat flow and widget configuration API.

---

#### [NEW] [server/src/modules/chat/](file:///d:/projects/chatFlow/server/src/modules/chat/)
- **session.model.ts**: `{ _id, botId, metadata, createdAt }`
- **message.model.ts**: `{ _id, sessionId, role: 'user'|'assistant', content, createdAt }`
- **chat.service.ts**: The RAG flow:
  1. Receive user message
  2. Generate embedding for the question
  3. Vector search for top-5 relevant chunks
  4. Build prompt with system instructions + context chunks + conversation history
  5. Call AI provider to generate response
  6. Store message pair in MongoDB
  7. Return response
- **chat.controller.ts**: REST handler
- **chat.routes.ts**:
  - `POST /api/chat/:botId/message` — send message, get AI response
  - `GET /api/chat/:botId/sessions` — list sessions (admin)
  - `GET /api/chat/sessions/:sessionId/messages` — get session history

#### [NEW] [server/src/modules/widget/](file:///d:/projects/chatFlow/server/src/modules/widget/)
- **widget.service.ts**: Generate embed script, validate widget access
- **widget.controller.ts**: Serve widget config
- **widget.routes.ts**:
  - `GET /api/widget/:botId/config` — public endpoint, returns widget theme/config
  - `GET /api/widget/:botId/script` — returns the embed `<script>` tag

---

### Phase 6: Frontend — Dashboard

React admin panel with TailwindCSS.

---

#### [NEW] [apps/dashboard/](file:///d:/projects/chatFlow/apps/dashboard/)
Initialize with `create-vite` (React + TypeScript template).

Key dependencies: `react-router-dom`, `@tanstack/react-query`, `zustand`, `axios`, `react-hot-toast`, `lucide-react`, `tailwindcss`

#### Pages & Components:

| Route | Page | Key Components |
|-------|------|----------------|
| `/login` | LoginPage | LoginForm, social auth buttons |
| `/signup` | SignupPage | SignupForm |
| `/dashboard` | DashboardPage | Stats cards, recent bots list |
| `/bots` | BotsPage | BotList, BotCard, CreateBotModal |
| `/bots/:id` | BotDetailPage | Tabs: Documents, Chat Preview, Widget Setup |
| `/bots/:id/documents` | DocumentsTab | FileUpload (drag & drop), DocumentList, processing status |
| `/bots/:id/chat` | ChatPreviewTab | Embedded chat interface for testing |
| `/bots/:id/widget` | WidgetSetupTab | Theme customizer, embed code generator, live preview |
| `/history` | ChatHistoryPage | Sessions list, message thread viewer |

#### Design System:
- **Theme**: Dark mode primary with light mode toggle
- **Colors**: Deep slate backgrounds (`#0f172a`), vibrant indigo accents (`#6366f1`), gradient CTAs
- **Typography**: Inter (headings) + JetBrains Mono (code)
- **Animations**: Framer Motion for page transitions, skeleton loaders
- **Components**: Glass-morphism cards, smooth hover states, status badges

#### Key Files:
- **[NEW] src/lib/api.ts**: Axios client with interceptors for JWT, base URL config
- **[NEW] src/stores/auth.store.ts**: Zustand store for auth state (user, token, login/logout)
- **[NEW] src/hooks/useBots.ts**: React Query hooks for bot CRUD
- **[NEW] src/hooks/useDocuments.ts**: React Query hooks for document operations
- **[NEW] src/hooks/useChat.ts**: React Query hooks for chat operations
- **[NEW] src/components/ui/**: Button, Input, Modal, Card, Badge, Spinner, EmptyState, etc.
- **[NEW] src/components/layout/AppLayout.tsx**: Sidebar + Header + Content area

---

### Phase 7: Chat Widget Package

Standalone embeddable widget built in library mode.

---

#### [NEW] [packages/widget/](file:///d:/projects/chatFlow/packages/widget/)

**Architecture**: Self-contained React app bundled as a single JS file using Vite library mode. Renders into a Shadow DOM to prevent CSS conflicts with the host page.

#### Key Components:
- **ChatWidget.tsx**: Main container — floating button + expandable chat panel
- **ChatBubble.tsx**: Individual message bubble (user vs. assistant styling)
- **MessageList.tsx**: Scrollable message list with auto-scroll
- **InputBar.tsx**: Text input with send button, typing indicator

#### Features:
- Floating button (bottom-right by default, configurable)
- Smooth open/close animation
- Mobile responsive (full-screen on small viewports)
- Theme customization via widget config from API
- Session persistence via `localStorage`
- Typing indicator during AI response

#### [NEW] packages/widget/src/embed.ts
Auto-initialization script:
```typescript
// Usage: <script src="https://chatflow.com/widget.js" data-bot-id="abc123"></script>
// Reads data-bot-id, fetches config, mounts widget
```

#### [NEW] packages/widget/vite.config.ts
Library mode build config outputting `chatflow-widget.iife.js` for `<script>` tag embedding.

---

### Phase 8: Docker & DevOps

Containerization for consistent development and future deployment.

---

#### [NEW] [server/Dockerfile](file:///d:/projects/chatFlow/server/Dockerfile)
Multi-stage build: install deps → compile TypeScript → run with minimal Node.js image.

#### [NEW] [apps/dashboard/Dockerfile](file:///d:/projects/chatFlow/apps/dashboard/Dockerfile)
Multi-stage: install → build → serve with nginx.

#### [MODIFY] [docker-compose.yml](file:///d:/projects/chatFlow/docker-compose.yml)
Add `server` and `dashboard` services to compose file, with proper dependency ordering and health checks.

#### [NEW] [README.md](file:///d:/projects/chatFlow/README.md)
Comprehensive README:
- Project description
- Architecture diagram
- Quick start guide (Docker Compose)
- Manual setup instructions
- Environment variables reference
- API documentation overview
- Widget integration guide
- Contributing guide

---

## Database Design (Detailed)

### MongoDB Collections

```mermaid
erDiagram
    USERS {
        ObjectId _id
        string name
        string email
        string password
        Date createdAt
        Date updatedAt
    }
    BOTS {
        ObjectId _id
        string name
        string description
        ObjectId userId
        string model
        string systemPrompt
        object widgetConfig
        Date createdAt
        Date updatedAt
    }
    DOCUMENTS {
        ObjectId _id
        ObjectId botId
        string fileName
        string fileType
        string filePath
        number fileSize
        string status
        number chunkCount
        string errorMessage
        Date createdAt
        Date updatedAt
    }
    CHAT_SESSIONS {
        ObjectId _id
        ObjectId botId
        object metadata
        Date createdAt
    }
    MESSAGES {
        ObjectId _id
        ObjectId sessionId
        string role
        string content
        Date createdAt
    }

    USERS ||--o{ BOTS : owns
    BOTS ||--o{ DOCUMENTS : has
    BOTS ||--o{ CHAT_SESSIONS : has
    CHAT_SESSIONS ||--o{ MESSAGES : contains
```

### PostgreSQL (pgvector)

| Column | Type | Description |
|--------|------|-------------|
| `id` | BIGSERIAL | Primary key |
| `document_id` | VARCHAR(24) | References MongoDB Document._id |
| `bot_id` | VARCHAR(24) | References MongoDB Bot._id |
| `chunk_index` | INTEGER | Position in the original document |
| `content` | TEXT | The actual text chunk |
| `embedding` | vector(1536) | OpenAI embedding vector |
| `metadata` | JSONB | Page number, source filename, etc. |

HNSW index on `embedding` column for fast cosine similarity search.

---

## RAG Pipeline (Detailed Flow)

```mermaid
sequenceDiagram
    participant U as User
    participant W as Widget/Dashboard
    participant API as Chat API
    participant ES as Embedding Service
    participant VS as Vector Store (pgvector)
    participant AI as AI Provider
    participant DB as MongoDB

    U->>W: "What are your refund policies?"
    W->>API: POST /api/chat/:botId/message
    API->>ES: generateEmbedding(question)
    ES->>AI: text-embedding-3-small(question)
    AI-->>ES: [0.12, -0.34, ...]
    ES-->>API: queryEmbedding
    API->>VS: searchSimilar(botId, queryEmbedding, topK=5)
    VS-->>API: relevant chunks[]
    API->>DB: Get conversation history
    DB-->>API: previous messages[]
    API->>AI: generateResponse(system + context + history + question)
    AI-->>API: "Our refund policy allows..."
    API->>DB: Store user message + AI response
    API-->>W: { response: "Our refund policy allows..." }
    W-->>U: Display answer
```

---

## API Endpoints Summary

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/auth/signup` | No | Create account |
| `POST` | `/api/auth/login` | No | Login, get JWT |
| `GET` | `/api/auth/me` | Yes | Get current user |
| `POST` | `/api/bots` | Yes | Create bot |
| `GET` | `/api/bots` | Yes | List user's bots |
| `GET` | `/api/bots/:id` | Yes | Get bot details |
| `PATCH` | `/api/bots/:id` | Yes | Update bot |
| `DELETE` | `/api/bots/:id` | Yes | Delete bot + data |
| `POST` | `/api/bots/:botId/documents` | Yes | Upload document |
| `GET` | `/api/bots/:botId/documents` | Yes | List documents |
| `DELETE` | `/api/bots/:botId/documents/:id` | Yes | Delete document |
| `POST` | `/api/chat/:botId/message` | No* | Send chat message |
| `GET` | `/api/chat/:botId/sessions` | Yes | List chat sessions |
| `GET` | `/api/chat/sessions/:id/messages` | Yes | Get session messages |
| `GET` | `/api/widget/:botId/config` | No | Get widget config |

\* Chat endpoint uses botId-based access (public for widget use).

---

## Key Dependencies

### Backend (server/)
| Package | Purpose |
|---------|---------|
| `express` | HTTP framework |
| `mongoose` | MongoDB ODM |
| `pg` + `pgvector` | PostgreSQL + vector search |
| `ioredis` | Redis client |
| `jsonwebtoken` + `bcryptjs` | Authentication |
| `zod` | Request validation |
| `multer` | File upload handling |
| `pdf-parse` | PDF text extraction |
| `openai` | OpenAI SDK |
| `@google/generative-ai` | Gemini SDK |
| `cors` + `helmet` + `morgan` | Security & logging |
| `tsx` | TypeScript execution (dev) |

### Dashboard (apps/dashboard/)
| Package | Purpose |
|---------|---------|
| `react` + `react-dom` | UI framework |
| `react-router-dom` | Routing |
| `@tanstack/react-query` | Server state management |
| `zustand` | Client state management |
| `axios` | HTTP client |
| `tailwindcss` | Styling |
| `lucide-react` | Icons |
| `framer-motion` | Animations |
| `react-hot-toast` | Notifications |
| `react-dropzone` | File upload UI |

### Widget (packages/widget/)
| Package | Purpose |
|---------|---------|
| `react` + `react-dom` | UI (bundled in library) |

---

## Verification Plan

### Automated Tests
```bash
# Backend tests (to be added iteratively)
cd server && pnpm test

# Type checking across monorepo
pnpm turbo typecheck

# Lint
pnpm turbo lint
```

### Manual Verification
After each phase, verify the following E2E flow:

1. **Start services**: `docker compose up -d` → MongoDB, PostgreSQL, Redis running
2. **Start backend**: `cd server && pnpm dev` → API on port 4000
3. **Start dashboard**: `cd apps/dashboard && pnpm dev` → Dashboard on port 5173
4. **Sign up** → Create account → JWT stored
5. **Create bot** → Configure name, model, system prompt
6. **Upload PDF** → File uploaded, ingestion starts, status updates to "completed"
7. **Test chat** → Ask question about PDF content → Get contextual AI response
8. **Generate widget** → Copy embed script → Paste in test HTML → Widget loads and works
9. **Chat history** → Verify sessions and messages are persisted and viewable

### Docker Verification
```bash
docker compose up --build
# All services start, dashboard accessible, API responds, chat works
```

---

## Execution Order

1. **Phase 1**: Project scaffolding + Docker (infrastructure)
2. **Phase 2**: Backend auth + core middleware
3. **Phase 3**: Bot CRUD + Document upload + Ingestion pipeline
4. **Phase 4**: AI providers + Vector store
5. **Phase 5**: Chat API (RAG flow) + Widget API
6. **Phase 6**: Dashboard UI (all pages)
7. **Phase 7**: Embeddable widget package
8. **Phase 8**: Docker production builds + README
