# ✅ Task Bounties DApp

A decentralized Task Bounties application built with **Hardhat** (Solidity), **Express + PostgreSQL** (Prisma), and **React** (Vite + TypeScript). Task posters lock ETH bounties on-chain with a deadline, hunters submit proof-of-work links, posters approve submissions to release payouts, and posters can cancel and reclaim their ETH if the deadline passes without an approved submission.

## Team
| Name | Roll no | Main part (contract / backend / frontend) |
|---|---|---|
| Wajeeha Mahmood | 23i-0105 | Smart Contract & Integration |
| Misbah Khan | 23i-0101 | Backend & Event Indexer |
| Ayesha Iqram | 23i-0109 | Frontend & Wallet UI |

## Architecture
```mermaid
flowchart LR
    FE["React Frontend (Vite)"] -- "HTTP (reads)" --> BE["Express API + Indexer"]
    BE <--> DB[("PostgreSQL (Prisma)")]
    FE -- "MetaMask signs (writes)" --> SC["TaskBounties.sol (Sepolia / Local)"]
    SC -- "Events (Alchemy webhook + reconciler)" --> BE
```

## Smart Contract (`contracts/contracts/TaskBounties.sol`)
- **Sepolia address:** *(Deploy with `npm run deploy:sepolia` and paste address + Etherscan link here)*
- **Functions:**
  - `postTask(title, description, deadline)` *(payable, anyone)* — locks ETH reward and emits `TaskPosted`
  - `submitWork(taskId, workUrl)` *(anyone except poster, before deadline, once per hunter)* — emits `WorkSubmitted`
  - `approveSubmission(taskId, submissionId)` *(poster only, open task)* — updates state (Checks-Effects-Interactions), pays ETH to winner, emits `BountyApproved`
  - `cancelAndRefund(taskId)` *(poster only, open task, after deadline)* — cancels task, refunds ETH to poster, emits `TaskCancelled`
- **Events:** `TaskPosted`, `WorkSubmitted`, `BountyApproved`, `TaskCancelled`
- **Custom Errors:** `ZeroReward`, `InvalidTitle`, `InvalidDescription`, `InvalidDeadline`, `TaskNotFound`, `TaskNotOpen`, `DeadlinePassed`, `DeadlineNotReached`, `PosterCannotSubmit`, `AlreadySubmitted`, `InvalidWorkUrl`, `NotTaskPoster`, `SubmissionNotFound`, `TransferFailed`

## API (`backend/src/api/`)
| Method & path | Returns |
|---|---|
| `GET /api/tasks?status=open\|paid\|cancelled&poster=0x...` | List of tasks with submission counts & confirmation status |
| `GET /api/tasks/:id` | Task details + all submissions |
| `GET /api/tasks/hunter/:address` | All submissions made by a hunter address |
| `GET /api/stats` | Global counts (tasks, open/paid tasks, submissions, total ETH paid) & sync status |

## Run It Locally
Prerequisites: **Node.js 22+**, **Docker Desktop** (or a Neon PostgreSQL URL), and **MetaMask**.

1. Install dependencies (from `dapp/`):
   ```bash
   npm install
   ```
2. Start a local Hardhat node (Terminal 1):
   ```bash
   npm run chain
   ```
3. Deploy & export ABI/address (Terminal 2):
   ```bash
   npm run deploy:local
   npm run export:local
   ```
4. Start PostgreSQL & configure `backend/.env`:
   ```bash
   npm run db:up
   cp backend/.env.example backend/.env
   ```
   Set in `backend/.env`:
   ```env
   DATABASE_URL="postgresql://voting:voting@localhost:5432/voting"
   RPC_URL="http://127.0.0.1:8545"
   CONFIRMATIONS=0
   LOG_CHUNK_BLOCKS=1000
   ```
5. Create the database migration & start the backend:
   ```bash
   npm run db:migrate -- --name task_bounties
   npm run backend
   ```
6. Start the frontend (Terminal 3):
   ```bash
   npm run frontend
   ```
7. Run tests & checks:
   ```bash
   npm run test -w contracts
   npm run test -w backend
   npm run test -w frontend
   npm run typecheck
   ```

## Deploy to Sepolia
1. Set Hardhat keystore keys in `contracts/`:
   ```bash
   npx hardhat keystore set SEPOLIA_RPC_URL
   npx hardhat keystore set SEPOLIA_PRIVATE_KEY
   ```
2. Deploy & export:
   ```bash
   npm run deploy:sepolia
   npm run export
   npm run webhook:query
   ```
3. Configure your Alchemy Custom Webhook with the output of `npm run webhook:query` and update `backend/.env`.

## Screenshots
*(Add 3–4 screenshots of the main pages, including a pending → confirmed transaction)*

## Demo Video
*(Add 3–5 minute demo video link here)*

## What We Learned / What Was Hard
*(Summarize key takeaways for your group)*
