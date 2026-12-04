# ✅ Task Bounties DApp

A full-stack decentralized **Task Bounties** application built in **100% TypeScript** with **Hardhat** (Solidity), **Express + PostgreSQL (Neon + Prisma)**, and **React** (Vite + TanStack Query + ethers v6).

Task posters lock ETH bounties on-chain with a deadline, hunters submit proof-of-work links, posters approve a submission to release the ETH payout immediately, and posters can cancel and reclaim their ETH if the deadline passes without an approved submission (stretch feature: **Deadlines & Refunds**).

---

## Team
| Name | Roll no | Main part (contract / backend / frontend) |
|---|---|---|
| Wajeeha Mahmood | 23i-0105 | Smart Contract & Integration |
| Misbah Khan | 23i-0101 | Backend & Event Indexer |
| Ayesha Iqram | 23i-0109 | Frontend & Wallet UI |

---

## Architecture

```mermaid
flowchart LR
    U([User]) --> FE["React Frontend (Vite + MetaMask)"]
    FE -- "HTTP GET (reads)" --> BE["Express API + Indexer"]
    BE <--> DB[("Neon PostgreSQL (Prisma)")]
    FE -- "MetaMask signs (writes)" --> SC["TaskBounties.sol"]
    SC -- "Events (Webhook + Reconciler)" --> BE
```

- **Reads:** React → Express REST API → Neon PostgreSQL (fast indexed queries, filtering, and status badges).
- **Writes:** React → MetaMask signs transaction → `TaskBounties.sol` emits event → Backend `decodeLog()` + `project()` indexes event into PostgreSQL.
- **Reorg & Idempotency Safety:** Every indexed row (`Task`, `Submission`) points to its `ChainEvent` (`txHash:logIndex`) with `onDelete: Cascade`, and the reconciler verifies confirmed blocks.

---

## Local Endpoints & Deployment Info
- **Frontend (React + Vite):** `http://localhost:5173/`
- **Backend API (Express):** `http://localhost:4000`
  - Health: `http://localhost:4000/health`
  - Readiness (DB + RPC): `http://localhost:4000/ready`
  - Stats: `http://localhost:4000/api/stats`
  - Tasks: `http://localhost:4000/api/tasks`
- **Local Hardhat RPC:** `http://127.0.0.1:8545` (Chain ID `31337`)
- **Contract Address (`TaskBounties`):** `0x5FbDB2315678afecb367f032d93F642f64180aa3`
- **Database:** Neon Cloud PostgreSQL (via `@prisma/adapter-pg` and `PrismaClient`)
- **Deployment Note:** All 3 layers (contract, Neon PostgreSQL backend/indexer, and React frontend) are implemented, seeded, tested, and verified end-to-end on the local Hardhat network + Neon PostgreSQL. Sepolia deployment/Alchemy webhook setup was blocked by an Alchemy account signup error, so the contract is configured and verified locally (`CONFIRMATIONS=0`, reconciler-based indexing).

---

## What Was Built & Changed
- **Smart Contract (`contracts/`):**
  - `contracts/contracts/TaskBounties.sol` — core bounty escrow contract with `postTask`, `submitWork`, `approveSubmission`, and `cancelAndRefund`, custom errors, events, and Checks-Effects-Interactions ETH transfers.
  - `contracts/test/TaskBounties.ts` — 10 Hardhat Mocha tests covering happy paths and revert cases.
  - `contracts/ignition/modules/TaskBounties.ts` & `contracts/scripts/dapp.config.ts` — Ignition deployment and ABI export config.
  - `contracts/scripts/seed-demo.ts` — seeds 3 sample tasks (`1 PAID`, `2 OPEN`) and 3 submissions for local testing and demoing.
- **Backend & Indexer (`backend/`):**
  - `backend/prisma/schema.prisma` & `backend/prisma/migrations/20261201112027_task_bounties/` — `Task` and `Submission` read-models projected from `ChainEvent` on Neon PostgreSQL.
  - `backend/src/indexer/decode.ts` & `backend/src/indexer/ingest.ts` — decodes `TaskPosted`, `WorkSubmitted`, `BountyApproved`, and `TaskCancelled` with out-of-order deferral.
  - `backend/src/api/tasks.ts`, `backend/src/api/system.ts`, `backend/src/app.ts` — REST endpoints for tasks, hunter submissions, and global stats.
  - `backend/test/indexing.test.ts` & `backend/vitest.config.ts` — 10 integration tests (with `30_000ms` timeout for remote Neon PostgreSQL).
- **Frontend (`frontend/`):**
  - `frontend/src/pages/TasksPage.tsx` — filterable bounty board (`All`, `Open`, `Paid`, `Cancelled`).
  - `frontend/src/pages/TaskDetailPage.tsx` — task details, `Submit Work` form, `Approve & Pay` action, and `Cancel & Refund ETH` action.
  - `frontend/src/pages/PostTaskPage.tsx` — create and fund a new ETH bounty.
  - `frontend/src/pages/MyBountiesPage.tsx` — view tasks you posted and work you submitted.
  - `frontend/src/lib/contract.ts`, `frontend/src/lib/api.ts`, `frontend/src/lib/types.ts`, `frontend/src/hooks/queries.ts`, `frontend/src/components/Layout.tsx`, `frontend/test/contract.test.ts`.

---

## Smart Contract Details (`TaskBounties.sol`)

### State-Changing Functions
| Function | Who can call | Description |
|---|---|---|
| `postTask(title, description, deadline)` | Anyone (`payable`) | Locks `msg.value` ETH as the bounty reward with a future deadline; emits `TaskPosted` |
| `submitWork(taskId, workUrl)` | Anyone except poster | Submits proof-of-work URL once per hunter before the deadline; emits `WorkSubmitted` |
| `approveSubmission(taskId, submissionId)` | Task poster only | Marks task `Paid`, updates state before transfer (Checks-Effects-Interactions), transfers ETH to winner, emits `BountyApproved` |
| `cancelAndRefund(taskId)` | Task poster only | After `deadline` passes on an `Open` task, marks task `Cancelled`, refunds ETH to poster, emits `TaskCancelled` |

### Events
- `TaskPosted(uint256 indexed taskId, address indexed poster, string title, string description, uint256 rewardWei, uint64 deadline)`
- `WorkSubmitted(uint256 indexed taskId, uint256 indexed submissionId, address indexed hunter, string workUrl)`
- `BountyApproved(uint256 indexed taskId, uint256 indexed submissionId, address indexed winner, uint256 rewardWei)`
- `TaskCancelled(uint256 indexed taskId, address indexed poster, uint256 refundWei)`

### Custom Errors
`ZeroReward`, `InvalidTitle`, `InvalidDescription`, `InvalidDeadline`, `TaskNotFound`, `TaskNotOpen`, `DeadlinePassed`, `DeadlineNotReached`, `PosterCannotSubmit`, `AlreadySubmitted`, `InvalidWorkUrl`, `NotTaskPoster`, `SubmissionNotFound`, `TransferFailed`

---

## API (`backend/src/api/`)

| Method & path | Returns |
|---|---|
| `GET /health` | Liveness check (`{ ok: true }`) |
| `GET /ready` | Readiness check verifying Neon PostgreSQL and RPC connectivity |
| `GET /api/tasks?status=open\|paid\|cancelled&poster=0x...` | List of tasks with submission counts and on-chain confirmation status |
| `GET /api/tasks/:id` | Full task details and all submitted work items |
| `GET /api/tasks/hunter/:address` | All submissions made by a specific hunter wallet address |
| `GET /api/stats` | Global counts (`tasks`, `openTasks`, `paidTasks`, `submissions`, `uniqueHunters`, `totalPaidWei`) & indexer sync status |

---

## Verification & Test Results

- **Smart Contract Tests (`npm run test -w contracts`):** **10 passing** (covers task posting, zero-reward/invalid-title/past-deadline reverts, work submission, duplicate/poster/expired reverts, ETH payout approval, non-poster/already-paid reverts, and post-deadline cancellation & refund).
- **Backend Integration Tests (`npm run test -w backend`):** **10 passing** across 2 test files (`test/indexing.test.ts` and `test/signature.test.ts` against Neon PostgreSQL — covers event decoding, projection, forged webhook rejection, idempotency, out-of-order deferral, reconciler backfill, and reorg cleanup).
- **Frontend Tests & Build (`npm run test -w frontend`, `npm run build`):** **3 passing** (`test/contract.test.ts`), TypeScript `tsc --noEmit` clean across all workspaces, and Vite production build succeeded.

---

## Run It Locally

Prerequisites: **Node.js 22+**, **MetaMask**, and a **PostgreSQL** database (Neon cloud URL or local Docker).

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Start a local Hardhat node (Terminal 1):**
   ```bash
   npm run chain
   ```
3. **Deploy, export ABI/address, and optionally seed demo data (Terminal 2):**
   ```bash
   npm run deploy:local
   npm run export:local
   npx hardhat run scripts/seed-demo.ts --network localhost   # run inside contracts/
   ```
4. **Configure `backend/.env`:**
   ```bash
   cp backend/.env.example backend/.env
   ```
   Set `DATABASE_URL` (e.g., your Neon PostgreSQL URL), `RPC_URL="http://127.0.0.1:8545"`, `CONFIRMATIONS=0`, and `LOG_CHUNK_BLOCKS=1000`.
5. **Run database migrations & start the backend:**
   ```bash
   npm run db:migrate -- --name task_bounties
   npm run backend
   ```
6. **Start the React frontend (Terminal 3):**
   ```bash
   npm run frontend
   ```
7. **Connect MetaMask:**
   - Open `http://localhost:5173/` in Chrome/Edge with MetaMask installed.
   - Click **Connect wallet** and approve adding the **Hardhat Local** network (`Chain ID: 31337`).
   - Import a Hardhat test account private key to test posting, submitting, approving, and refunding bounties.

---

## Screenshots

### Post a Task Bounty
![Post a Task Bounty](docs/screenshots/post-task.jpg)

---

## Demo Video
*(Add 3–5 minute demo video link here)*

---

## What We Learned / What Was Hard
- **Event-Sourced Indexing & Reorgs:** Keeping the database strictly derived from smart contract events (`ChainEvent` → `Task` / `Submission` with `onDelete: Cascade`) made reorg handling and idempotent retries clean, and taught us why events must emit every field the UI needs.
- **Checks-Effects-Interactions & Precision:** Updating `task.status = TaskStatus.Paid` before calling `sub.hunter.call{value: reward}("")` prevents reentrancy, and storing `uint256` wei amounts as `String` in PostgreSQL/JSON avoids JavaScript `Number` precision loss.
- **Remote Cloud Database Latency:** Running integration tests against a remote Neon PostgreSQL database introduced network round-trip latency compared to local Docker, requiring higher Vitest timeouts (`30_000ms`) in `vitest.config.ts`.
- **Browser Wallet Detection & External Services:** Understanding how `window.ethereum` injection works in browser extensions vs. embedded panes, and handling external RPC/webhook setup constraints cleanly.
