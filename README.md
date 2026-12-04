# Task Bounties DApp

A full-stack decentralized **Task Bounties** application built in **100% TypeScript** with **Hardhat** (Solidity), **Express + PostgreSQL (Neon + Prisma)**, and **React** (Vite + TanStack Query + ethers v6).

Task posters lock ETH bounties on-chain with a deadline, hunters submit proof-of-work links, posters approve a submission to release the ETH payout immediately, and posters can cancel and reclaim their ETH if the deadline passes without an approved submission (stretch feature: **Deadlines & Refunds**).

---

## Team
| Name | Roll no | Main part (contract / backend / frontend) |
|---|---|---|
| Wajeeha Mahmood | 23i-0105 | Smart Contract ,Integration ,Frontend ,Backend & Video Formation |
| Misbah Khan | 23i-0101 | Frontend ,Backend & Event Indexer |
| Ayesha Iqram | 23i-0109 | Frontend ,Backend & Wallet UI |

---

## Architecture

```mermaid
flowchart LR
    U([User]) --> FE["React Frontend (Vite + MetaMask)"]
    FE -- "HTTP GET (reads)" --> BE["Express API + Indexer"]
    BE <--> DB[("Neon PostgreSQL (Prisma)")]
    FE -- "MetaMask signs (writes)" --> SC["TaskBounties.sol (Sepolia)"]
    SC -- "Events (Reconciler eth_getLogs)" --> BE
```

- **Reads:** React → Express REST API → Neon PostgreSQL (fast indexed queries, filtering, and status badges).
- **Writes:** React → MetaMask signs transaction → `TaskBounties.sol` emits event → Backend `decodeLog()` + `project()` indexes event into PostgreSQL.
- **Reorg & Idempotency Safety:** Every indexed row (`Task`, `Submission`) points to its `ChainEvent` (`txHash:logIndex`) with `onDelete: Cascade`, and the reconciler verifies confirmed blocks.
- **Indexing Note:** Reconciler-only indexing (`eth_getLogs` polling) is used for event indexing because Alchemy webhook setup was skipped; the reconciler automatically backfills and confirms all contract events from the deploy block.

---

## Smart Contract & Sepolia Deployment

- **Contract:** `TaskBounties` (`contracts/contracts/TaskBounties.sol`)
- **Network:** Ethereum Sepolia Testnet (`Chain ID: 11155111`)
- **Sepolia Address:** [`0xd8628B36cdAfa2001afA2A6D9187D3D94E8e6291`](https://sepolia.etherscan.io/address/0xd8628B36cdAfa2001afA2A6D9187D3D94E8e6291)
- **Deploy Block:** `12268651`
- **Database:** Neon Cloud PostgreSQL (`@prisma/adapter-pg` + `PrismaClient`)

### State-Changing Functions
| Function | Who can call | Description |
|---|---|---|
| `postTask(title, description, deadline)` | Anyone (`payable`) | Locks `msg.value` ETH as the bounty reward with a future deadline; emits `TaskPosted` |
| `submitWork(taskId, workUrl)` | Anyone except poster | Submits proof-of-work URL once per hunter before the deadline; emits `WorkSubmitted` |
| `approveSubmission(taskId, submissionId)` | Task poster only | Marks task `Paid`, updates state before transfer (Checks-Effects-Interactions), transfers ETH to winner, emits `BountyApproved` |
| `cancelAndRefund(taskId)` | Task poster only | After `deadline` passes on an `Open` task, marks task `Cancelled`, refunds ETH to poster, emits `TaskCancelled` |

### Events & Custom Errors
- **Events:** `TaskPosted`, `WorkSubmitted`, `BountyApproved`, `TaskCancelled`
- **Custom Errors:** `ZeroReward`, `InvalidTitle`, `InvalidDescription`, `InvalidDeadline`, `TaskNotFound`, `TaskNotOpen`, `DeadlinePassed`, `DeadlineNotReached`, `PosterCannotSubmit`, `AlreadySubmitted`, `InvalidWorkUrl`, `NotTaskPoster`, `SubmissionNotFound`, `TransferFailed`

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
   Set `DATABASE_URL` (your Neon PostgreSQL URL), `RPC_URL="http://127.0.0.1:8545"` (or Sepolia RPC for Sepolia), `CONFIRMATIONS=0`, and `LOG_CHUNK_BLOCKS=1000`.
5. **Run database migrations & start the backend:**
   ```bash
   npm run db:migrate -- --name task_bounties
   npm run backend
   ```
6. **Start the React frontend (Terminal 3):**
   ```bash
   npm run frontend
   ```
   Open `http://localhost:5173/` in Chrome/Edge with MetaMask installed.

---

## Screenshots

![Post a Task Bounty](docs/screenshots/post-task.jpg)

![Screenshot 1](docs/screenshots/Screenshot%202026-12-03%20184850.png)

![Screenshot 2](docs/screenshots/Screenshot%202026-12-03%20184955.png)

![Screenshot 3](docs/screenshots/Screenshot%202026-12-04%20125627.png)

![Screenshot 4](docs/screenshots/Screenshot%202026-12-04%20125636.png)

![Screenshot 5](docs/screenshots/Screenshot%202026-12-04%20125700.png)

![Screenshot 6](docs/screenshots/Screenshot%202026-12-04%20125714.png)

![Screenshot 7](docs/screenshots/Screenshot%202026-12-04%20125724.png)

### Sepolia Deployment
![Sepolia Deployment 1](docs/screenshots/Screenshot%202026-12-04%20145509.png)

![Sepolia Deployment 2](docs/screenshots/Screenshot%202026-12-04%20145635.png)

---

## Demo Video
- **Google Drive:** https://drive.google.com/file/d/1Jw4o8OVm4FjKF95QVFQsFEHWciwlVD6k/view?usp=sharing
- **GitHub:** [Watch Demo Video (`task_bounties_demo_video_final.mp4`)](docs/task_bounties_demo_video_final.mp4)

---

## What We Learned / What Was Hard
- **Event-Sourced Indexing & Reorgs:** Keeping the database strictly derived from smart contract events (`ChainEvent` → `Task` / `Submission` with `onDelete: Cascade`) made reorg handling and idempotent retries clean, and taught us why events must emit every field the UI needs.
- **Checks-Effects-Interactions & Precision:** Updating `task.status = TaskStatus.Paid` before calling `sub.hunter.call{value: reward}("")` prevents reentrancy, and storing `uint256` wei amounts as `String` in PostgreSQL/JSON avoids JavaScript `Number` precision loss.
- **Remote Cloud Database Latency:** Running integration tests against a remote Neon PostgreSQL database introduced network round-trip latency compared to local Docker, requiring higher Vitest timeouts (`30_000ms`) in `vitest.config.ts`.
- **Sepolia Deployment & MetaMask Setup:** Configuring Hardhat 3 keystore variables, funding a practice wallet via the Google Cloud Sepolia faucet, and switching MetaMask to Sepolia test networks.
