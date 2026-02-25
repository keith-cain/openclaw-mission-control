<p align="center">
  <img src="mission-control.png" alt="Mission Control" width="600" />
</p>

<h1 align="center">🦞 OpenClaw Mission Control 🦞</h1>

<p align="center">
  <strong>AI Agent Orchestration Dashboard</strong>
</p>

<p align="center">
  Create tasks, plan with AI, dispatch to agents, and monitor execution in real time.
</p>

---

## Overview

Mission Control is a web-based dashboard for orchestrating AI agents via the [OpenClaw Gateway](https://github.com/openclaw/openclaw). It provides task management, AI-assisted planning, agent assignment, and real-time visibility into agent activity. The dashboard runs as a Next.js application and communicates with the gateway over WebSocket.

---

## Features

| Feature | Description |
|--------|-------------|
| **Task Management** | Kanban board with drag-and-drop across seven status columns |
| **AI Planning** | Interactive Q&A flow; the AI asks clarifying questions before work begins |
| **Agent System** | Automatic creation of specialized agents, task assignment, and real-time progress tracking |
| **Gateway Agent Discovery** | Import existing agents from OpenClaw Gateway with one click |
| **OpenClaw Integration** | WebSocket connection to OpenClaw Gateway for agent orchestration |
| **Docker** | Production-oriented Dockerfile and Docker Compose for deployment |
| **Security** | Bearer token authentication, HMAC webhooks, Zod validation, path traversal protection, security headers |
| **Live Feed** | Real-time event stream for agent activity, task updates, and system events |
| **Multi-Machine** | Run the dashboard and agents on different hosts (Tailscale supported for remote access) |

---

## Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                       YOUR MACHINE                            │
│                                                               │
│  ┌─────────────────┐          ┌──────────────────────────┐   │
│  │ Mission Control  │◄────────►│    OpenClaw Gateway      │   │
│  │   (Next.js)      │   WS     │  (AI Agent Runtime)       │   │
│  │   Port 4000      │          │  Port 18789               │   │
│  └────────┬─────────┘          └───────────┬──────────────┘   │
│           │                                │                   │
│           ▼                                ▼                   │
│  ┌─────────────────┐          ┌──────────────────────────┐   │
│  │     SQLite       │          │     AI Provider          │   │
│  │    Database      │          │  (Anthropic / OpenAI)     │   │
│  └─────────────────┘          └──────────────────────────┘   │
└──────────────────────────────────────────────────────────────┘
```

- **Mission Control** — This dashboard (Next.js UI and API).
- **OpenClaw Gateway** — AI runtime that runs and executes tasks ([openclaw/openclaw](https://github.com/openclaw/openclaw)).

---

## Quick Start

### Prerequisites

- **Node.js** v18 or later — [nodejs.org](https://nodejs.org/)
- **OpenClaw Gateway** — `npm install -g openclaw`
- **AI API key** — Anthropic (recommended), OpenAI, Google, or others via OpenRouter

### Installation

```bash
git clone https://github.com/crshdn/mission-control.git
cd mission-control

npm install
cp .env.example .env.local
```

Edit `.env.local`:

```env
OPENCLAW_GATEWAY_URL=ws://127.0.0.1:18789
OPENCLAW_GATEWAY_TOKEN=your-token-here
```

The gateway token is in `~/.openclaw/openclaw.json` under `gateway.token`.

### Run

```bash
# Terminal 1: start OpenClaw Gateway
openclaw gateway start

# Terminal 2: start Mission Control
npm run dev
```

Then open **http://localhost:4000**.

### Production

```bash
npm run build
npx next start -p 4000
```

---

## Docker

Mission Control can run in Docker using the included `Dockerfile` and `docker-compose.yml`.

### Prerequisites

- Docker Desktop, or Docker Engine with the Compose plugin
- OpenClaw Gateway running on the host or another reachable host

### 1. Configure environment

```bash
cp .env.example .env
```

Set at least:

```env
OPENCLAW_GATEWAY_URL=ws://host.docker.internal:18789
OPENCLAW_GATEWAY_TOKEN=your-token-here
```

- Use `host.docker.internal` when the gateway runs on the host.
- For a gateway on another machine, use its reachable `ws://` or `wss://` URL.

### 2. Build and start

```bash
docker compose up -d --build
```

Open **http://localhost:4000**.

### 3. Common commands

```bash
# View logs
docker compose logs -f mission-control

# Stop
docker compose down

# Stop and remove volumes (removes SQLite and workspace data)
docker compose down -v
```

### Data persistence

Compose uses named volumes:

- `mission-control-data` — SQLite database (`/app/data`)
- `mission-control-workspace` — Workspace files (`/app/workspace`)

---

## How It Works

```
 CREATE          PLAN            ASSIGN          EXECUTE         DELIVER
┌────────┐    ┌────────┐    ┌────────────┐    ┌──────────┐    ┌────────┐
│  New   │───►│  AI    │───►│   Agent    │───►│  Agent   │───►│  Done  │
│  Task  │    │  Q&A   │    │  Created   │    │  Works   │    │   ✓    │
└────────┘    └────────┘    └────────────┘    └──────────┘    └────────┘
```

1. **Create a task** — Enter title and description.
2. **AI planning** — The AI asks clarifying questions to define scope and requirements.
3. **Agent assignment** — A specialized agent is created from your answers.
4. **Execution** — The agent performs the work (code, browsing, file operations, etc.).
5. **Delivery** — Results and deliverables appear in Mission Control.

### Task flow

```
PLANNING → INBOX → ASSIGNED → IN PROGRESS → TESTING → REVIEW → DONE
```

Tasks can be moved between columns manually or advanced automatically by the system.

---

## Configuration

### Environment variables

| Variable | Required | Default | Description |
|----------|:--------:|---------|-------------|
| `OPENCLAW_GATEWAY_URL` | Yes | `ws://127.0.0.1:18789` | WebSocket URL of the OpenClaw Gateway |
| `OPENCLAW_GATEWAY_TOKEN` | Yes | — | Authentication token for the gateway |
| `MC_API_TOKEN` | No | — | API authentication (enables auth middleware) |
| `WEBHOOK_SECRET` | No | — | HMAC secret for webhook signature verification |
| `DATABASE_PATH` | No | `./mission-control.db` | Path to the SQLite database file |
| `WORKSPACE_BASE_PATH` | No | `~/Documents/Shared` | Base directory for workspace files |
| `PROJECTS_PATH` | No | `~/Documents/Shared/projects` | Directory for project folders |

### Security (production)

Generate strong values for production:

```bash
# API token
openssl rand -hex 32

# Webhook secret
openssl rand -hex 32
```

Add to `.env.local`:

```env
MC_API_TOKEN=<your-64-char-hex-token>
WEBHOOK_SECRET=<your-64-char-hex-token>
```

When `MC_API_TOKEN` is set:

- External API requests must send `Authorization: Bearer <token>`
- Same-origin browser requests continue to work
- SSE streams accept the token as a query parameter

See [PRODUCTION_SETUP.md](PRODUCTION_SETUP.md) for full production guidance.

---

## Multi-Machine Setup

Mission Control and OpenClaw can run on different machines. Point Mission Control at the gateway host:

```env
OPENCLAW_GATEWAY_URL=ws://YOUR_SERVER_IP:18789
OPENCLAW_GATEWAY_TOKEN=your-shared-token
```

### Tailscale (recommended for remote)

```env
OPENCLAW_GATEWAY_URL=wss://your-machine.tailnet-name.ts.net
OPENCLAW_GATEWAY_TOKEN=your-shared-token
```

---

## Database

The SQLite database is created automatically at `./mission-control.db`.

```bash
# Reset database
rm mission-control.db

# List tables
sqlite3 mission-control.db ".tables"
```

---

## Project Structure

```
mission-control/
├── src/
│   ├── app/                    # Next.js pages and API routes
│   │   ├── api/
│   │   │   ├── tasks/          # Task CRUD, planning, dispatch
│   │   │   ├── agents/         # Agent management
│   │   │   ├── openclaw/       # Gateway proxy endpoints
│   │   │   └── webhooks/       # Agent completion webhooks
│   │   ├── settings/           # Settings page
│   │   └── workspace/[slug]/   # Workspace dashboard
│   ├── components/             # React components
│   │   ├── MissionQueue.tsx    # Kanban board
│   │   ├── PlanningTab.tsx     # AI planning UI
│   │   ├── AgentsSidebar.tsx   # Agent panel
│   │   ├── LiveFeed.tsx        # Real-time events
│   │   └── TaskModal.tsx       # Task create/edit
│   └── lib/
│       ├── db/                 # SQLite and migrations
│       ├── openclaw/           # Gateway client, device identity
│       ├── validation.ts       # Zod schemas
│       └── types.ts            # TypeScript types
├── scripts/                    # Bridge and hook scripts
├── src/middleware.ts           # Auth middleware
├── .env.example                # Environment template
└── CHANGELOG.md                # Version history
```

---

## Troubleshooting

<details>
<summary><strong>Cannot connect to OpenClaw Gateway</strong></summary>

1. Confirm the gateway is running: `openclaw gateway status`
2. Check `OPENCLAW_GATEWAY_URL` and `OPENCLAW_GATEWAY_TOKEN` in `.env.local`
3. Ensure port 18789 is not blocked by the firewall
</details>

<details>
<summary><strong>Planning questions do not load</strong></summary>

1. Inspect gateway logs: `openclaw gateway logs`
2. Confirm the AI API key is valid and has quota
3. Reload the page and open the task again
</details>

<details>
<summary><strong>Port 4000 already in use</strong></summary>

**Linux / macOS:**

```bash
lsof -i :4000
kill -9 <PID>
```

**Windows (PowerShell):**

```powershell
netstat -ano | findstr :4000
taskkill /PID <PID> /F
```
</details>

---

## Contributing

1. Fork the repository
2. Create a branch: `git checkout -b feature/your-feature`
3. Commit changes: `git commit -m 'feat: description'`
4. Push: `git push origin feature/your-feature`
5. Open a Pull Request

---

## License

MIT. See the repository for details.
