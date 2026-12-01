# EasyPay

EasyPay is a payment platform that explores how AI agents can help people prepare digital-asset payments without taking control away from them. Users create agents for specific responsibilities, describe a payment in plain language, review the structured request, and authorize each payment themselves.

The guiding rule is:

> **AI interprets. The backend validates. The user authorizes. The user's wallet signs.**

EasyPay is **testnet-only** and supports **USDC as its sole payment asset**. The current network configuration targets Ethereum Sepolia and test USDC. Native testnet ETH may be used for gas only. Do not configure mainnet assets or use real funds.

## What EasyPay is for

People often repeat similar payments or need a clear way to keep spending within preset limits. EasyPay demonstrates how an AI assistant can turn a natural-language request into a reviewable payment proposal while deterministic financial controls and an explicit human approval step remain in charge.

For example, a user can tell a “Shopping Assistant” to prepare a payment of 45 USDC to a supplier. The AI extracts the proposed amount and recipient; the backend checks the agent's active state, configured limits, recipient permissions, balance, and risk. The request remains pending until the user reviews it and approves it with that agent's PIN. The connected wallet is responsible for signing the transfer.

Agents do not have independent authority to move funds. The AI does not receive approval PINs or wallet private keys, and an AI response alone cannot authorize a payment.

## Application features

### Accounts and protected workspace

- Register and sign in with email/password; Google sign-in is available when OAuth credentials are configured.
- Better Auth manages sessions.
- The home, login, and registration pages are public; dashboard pages require a signed-in session.
- Server-side API access scopes private records to the authenticated user.

### AI agents

- Create and manage multiple agents, each with a name, description, responsibility, and instructions.
- Configure independent total, per-transaction, daily, weekly, and monthly USDC limits.
- Set approved and restricted recipient addresses, pause or reactivate agents, and update agent settings.
- Assign each agent its own four-digit approval PIN. PINs are stored as hashes; repeated failures trigger a temporary lockout.
- Keep transaction records separate from an agent's active configuration.

### Natural-language conversations

- Ask an agent to prepare a payment or propose configuration changes in plain language.
- Convert supported payment instructions into structured USDC proposals.
- Present proposed agent configuration changes for user review before applying them.
- Use Groq's OpenAI-compatible API when `GROQ_API_KEY` is configured.
- Keep AI processing separate from financial authorization and transaction signing.

### Financial controls and approvals

- Create pending payment approval requests from proposals.
- Recheck balance, agent status, spending limits, recipient permissions, and risk before accepting approval.
- Require the relevant agent's PIN for each approval and lock PIN verification after repeated failures.
- Expire stale requests and allow users to reject requests.
- Enforce budgets and recipient rules in backend logic rather than relying on AI-generated decisions.

### Wallet and USDC payments

- Connect an EVM wallet such as MetaMask or WalletConnect.
- Check the configured testnet and display the connected address and test USDC balance.
- Prepare an approved USDC transfer for the connected wallet to sign.
- Verify the submitted transaction hash against a blockchain receipt before recording final status.
- Do not store wallet private keys in the application.

Only USDC is treated as a payment asset. The native Sepolia token is reserved for network gas and is not included in payment balances or spending analytics.

### Schedules, history, and analytics

- Create one-time or recurring USDC schedules.
- When a schedule is due, the backend worker creates a pending approval request. It does **not** send a payment automatically; every occurrence still requires the user's approval and the agent's PIN.
- View transaction history and filter the history by agent.
- Review spending summaries and ask supported natural-language questions about stored transaction data.
- Assess payment risk using deterministic signals such as duplicates, recipient familiarity, amount, and transaction frequency.
- Show pending scheduled approvals in dashboard notifications.

## Project structure

```text
easypay/
├── backend/
│   ├── app/
│   │   ├── agents/                 # Agent rules, conversations, and PIN security
│   │   ├── ai/                     # Natural-language interpretation
│   │   ├── analytics/              # Database-backed spending analytics
│   │   ├── api/
│   │   │   ├── user_authentication/
│   │   │   └── v1/
│   │   │       ├── agents/
│   │   │       ├── analytics/
│   │   │       ├── approvals/
│   │   │       ├── payments/
│   │   │       ├── scheduled_payments/
│   │   │       └── wallet/
│   │   ├── approvals/              # PIN and financial-control workflow
│   │   ├── authentication/         # Authenticated-user dependencies
│   │   ├── blockchain/             # Web3 and receipt integration
│   │   ├── core/                   # Runtime configuration
│   │   ├── database/               # SQLAlchemy session management
│   │   ├── fraud_detection/        # Deterministic transaction risk checks
│   │   ├── models/                 # SQLAlchemy database models
│   │   ├── payments/               # Payment preparation and confirmation
│   │   ├── scheduled_payments/     # Schedule service and background worker
│   │   └── schemas/                # Pydantic request/response schemas
│   ├── alembic/versions/           # Database migrations
│   ├── tests/
│   │   ├── integration/
│   │   └── unit/
│   ├── .env.example
│   ├── main.py
│   └── requirements.txt
├── contracts/                      # Reserved for future contract work
├── docs/
├── frontend/
│   ├── public/                     # Static assets
│   ├── src/
│   │   ├── app/
│   │   │   ├── (auth)/             # Login and registration
│   │   │   ├── (dashboard)/        # Protected product routes
│   │   │   └── api/auth/           # Better Auth API route
│   │   ├── components/
│   │   │   ├── my-components/      # Product UI
│   │   │   └── ui/                 # Shared UI primitives
│   │   ├── features/               # Feature schemas and client services
│   │   ├── lib/                    # Auth, wallet, and shared utilities
│   │   ├── server-actions/         # Server-side mutations and data actions
│   │   ├── services/
│   │   └── stores/
│   ├── .env.example
│   └── package.json
├── .env.example                    # Environment variable reference
└── README.md
```

The frontend is a Next.js App Router application. The backend is a FastAPI service. Both use Supabase PostgreSQL for application data and authentication; Alembic manages backend schema migrations. The `contracts/` directory is currently reserved—there are no custom smart contracts in the project yet.

## Technology

- **Frontend:** Next.js, TypeScript, Tailwind CSS, shadcn/ui, React Hook Form, and Zod.
- **Backend:** Python, FastAPI, SQLAlchemy, Pydantic, Alembic, and Web3.py.
- **Database and authentication:** Supabase PostgreSQL and Better Auth.
- **AI:** Groq's OpenAI-compatible chat-completions API.
- **Wallets:** EVM wallets on Ethereum Sepolia; payment asset is USDC only.

## Local development

### Configuration

Use the root `.env.example` as a reference and create:

- `backend/.env` from `backend/.env.example`.
- `frontend/.env.local` from `frontend/.env.example`.

Configure the same database URL, Better Auth secret, and Better Auth URL in both applications where required. For the frontend, set `DATABASE_SSL_CA` to the PEM contents of the Supabase database root certificate if production certificate verification needs it; TLS verification remains enabled. Keep secrets such as database credentials, OAuth secrets, and the Groq API key out of browser-exposed `NEXT_PUBLIC_` variables. Google OAuth, Groq conversations, RPC access, and WalletConnect require their respective credentials. The local app defaults are `http://localhost:3000` for Next.js and `http://localhost:8000` for FastAPI. The network template defaults to Sepolia (`CHAIN_ID=11155111`); use the correct USDC testnet contract for the configured network.

### Backend

From PowerShell:

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
alembic upgrade head
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Set the required values in `backend/.env` before starting. The health endpoint is `http://localhost:8000/health`; the interactive API docs are at `http://localhost:8000/docs`.

### Frontend

Open a second PowerShell terminal:

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

Set the required values in `frontend/.env.local`, then open `http://localhost:3000`.

## Testing

From `backend/`, run the unit and integration test suites:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

The tests cover authentication boundaries, agent ownership, PIN hashing and lockout, approval controls, payment execution authorization and receipt confirmation, spending limits, schedules, analytics, fraud checks, and blockchain receipt handling. Chain calls are mocked in unit tests; the suite does not submit live Sepolia transactions.

To inspect or render migrations without applying them:

```powershell
.\.venv\Scripts\python.exe -m alembic history --verbose
.\.venv\Scripts\python.exe -m alembic upgrade head --sql
```

From `frontend/`, run available quality checks:

```powershell
npx tsc --noEmit
npm run lint
npm run build
```


