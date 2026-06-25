# 🚀 ChatFlow AI

<div align="center">

**Open-source AI chatbot platform with RAG architecture**

*Upload PDFs → Train AI → Embed a chat widget anywhere*

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-61DAFB?logo=react&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=node.js&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)

</div>

---

## 📋 Features

- **🔐 Authentication** — JWT-based signup/login
- **🤖 Bot Management** — Create multiple AI chatbots with different configurations
- **📄 Document Ingestion** — Upload PDFs, TXT, and MD files
- **🧠 RAG Architecture** — Retrieval-Augmented Generation for accurate, context-aware responses
- **💬 Chat Widget** — Embeddable widget for any website with a single `<script>` tag
- **🔌 Pluggable AI** — Support for OpenAI and Google Gemini
- **⚡ Redis Caching** — Cached responses for reduced latency
- **📊 Chat History** — View all conversations per bot

## 🏗️ Architecture

```
React Dashboard ──→ Express API Gateway
                         │
              ┌──────────┼──────────┐
              │          │          │
          Auth API    Bot API   Chat API
              │          │          │
              └──────────┼──────────┘
                         │
                ┌────────┼────────┐
                │        │        │
             MongoDB   Redis   pgvector
                                  │
                           OpenAI / Gemini
```

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React, TypeScript, Vite, TailwindCSS v4, Zustand, React Query |
| **Backend** | Node.js, Express, TypeScript, Zod |
| **Database** | MongoDB (Mongoose), PostgreSQL + pgvector |
| **Cache** | Redis (ioredis) |
| **AI** | OpenAI (GPT-4o-mini), Google Gemini (2.0 Flash) |
| **Widget** | Standalone React bundle (IIFE) |

## 🚀 Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) v20+
- [pnpm](https://pnpm.io/) v9+
- [Docker](https://www.docker.com/) (for databases)

### 1. Clone & Install

```bash
git clone https://github.com/yourusername/chatflow-ai.git
cd chatflow-ai
pnpm install
```

### 2. Start Infrastructure

```bash
docker compose up -d
```

This starts MongoDB, PostgreSQL (with pgvector), and Redis.

### 3. Configure Environment

```bash
cp .env.example .env
# Edit .env with your API keys
```

Required: Set at least one of `OPENAI_API_KEY` or `GEMINI_API_KEY`.

### 4. Start Development

```bash
# Terminal 1: Backend
cd server && pnpm dev

# Terminal 2: Dashboard
cd apps/dashboard && pnpm dev
```

- Dashboard: http://localhost:5173
- API: http://localhost:4000
- Health check: http://localhost:4000/api/health

## 📁 Project Structure

```
chatflow-ai/
├── apps/
│   └── dashboard/        # React admin dashboard
├── packages/
│   └── widget/           # Embeddable chat widget (@chatflow/widget)
├── server/               # Express API backend
│   └── src/
│       ├── config/       # Database & env config
│       ├── modules/      # Feature modules (auth, bots, chat, documents, widget)
│       ├── providers/    # AI provider abstraction (OpenAI, Gemini)
│       ├── services/     # Shared services (embeddings, vector store)
│       ├── middleware/    # Express middleware
│       ├── models/       # Mongoose models
│       └── utils/        # Utilities (chunker, PDF parser, logger)
├── docker-compose.yml    # Infrastructure services
└── pnpm-workspace.yaml   # Monorepo config
```

## 🔗 API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/signup` | ❌ | Create account |
| POST | `/api/auth/login` | ❌ | Login |
| GET | `/api/auth/me` | ✅ | Current user |
| POST | `/api/bots` | ✅ | Create bot |
| GET | `/api/bots` | ✅ | List bots |
| GET | `/api/bots/:id` | ✅ | Get bot |
| PATCH | `/api/bots/:id` | ✅ | Update bot |
| DELETE | `/api/bots/:id` | ✅ | Delete bot |
| POST | `/api/bots/:botId/documents` | ✅ | Upload document |
| GET | `/api/bots/:botId/documents` | ✅ | List documents |
| DELETE | `/api/bots/:botId/documents/:id` | ✅ | Delete document |
| POST | `/api/chat/:botId/message` | ❌ | Send message (widget) |
| GET | `/api/chat/:botId/sessions` | ✅ | List sessions |
| GET | `/api/widget/:botId/config` | ❌ | Widget config |

## 💬 Widget Integration

Add this script to any webpage:

```html
<script
  src="https://your-domain.com/widget/chatflow-widget.iife.js"
  data-bot-id="YOUR_BOT_ID"
  data-api-url="https://your-api-domain.com"
  defer>
</script>
```

## 📝 Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `MONGODB_URI` | ✅ | `mongodb://localhost:27017/chatflow` | MongoDB connection |
| `PG_CONNECTION_STRING` | ✅ | `postgresql://...` | PostgreSQL (pgvector) |
| `REDIS_URL` | ✅ | `redis://localhost:6379` | Redis |
| `JWT_SECRET` | ✅ | — | JWT signing secret |
| `OPENAI_API_KEY` | ⚡ | — | OpenAI API key |
| `GEMINI_API_KEY` | ⚡ | — | Google Gemini API key |

⚡ At least one AI provider key is required.

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.
