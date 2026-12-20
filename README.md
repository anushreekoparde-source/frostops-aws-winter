# FrostOps — AI Cloud Cost & Winter Traffic Auto-Guardian

A full-stack dark-mode DevOps / SRE dashboard built with **React, Vite, TypeScript, Tailwind CSS**, and an **AWS Lambda + DynamoDB-ready Node.js/Express backend** for managing winter holiday traffic spikes on AWS (`ap-south-1`).

## Key Features

1. **Bring Your Own Log (`Paste Raw Log`)**: Paste any raw CloudWatch JSON or plain-text error log (with one-click sample EC2/RDS error loaders) and analyze it via `POST /api/analyze`.
2. **Dry-Run / Blast Radius Safety Preview**: Run a pre-flight IAM, ASG/Lambda/RDS/S3 safety check (`Downtime Risk`, `Affected Users`, `Rollback Time`, validation checks) before applying auto-fix.
3. **Engineer View vs Manager View Toggle**: Switch cleanly between full technical root cause + copyable AWS CLI commands and a crisp plain-English / Hinglish business impact summary with monthly ₹ saved.
4. **One-Click Export Post-Mortem Report (`.md`)**: Download a formatted Markdown incident post-mortem with timestamp, root cause, dry-run result, applied AWS CLI command, and monthly ₹ saved.
5. **AWS-Ready Backend with Persistence**: Express server (`backend/server.ts`) + AWS Lambda handler (`backend/lambdaHandler.ts`) backed by **Amazon DynamoDB** (`@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`) with automatic local JSON fallback (`backend/incidents_db.json`).

---

## Run Locally (Frontend + Backend)

### 1. Start the Backend (`http://localhost:3001`)

```powershell
cd c:\Users\com\OneDrive\Desktop\frostops\backend
npm install
copy .env.example .env   # Optional: add GEMINI_API_KEY
npm run dev
```

Without `GEMINI_API_KEY` or AWS credentials, the backend seamlessly runs built-in SRE heuristic analysis and persists incidents in `backend/incidents_db.json` across refreshes.

### 2. Start the Frontend (`http://localhost:5173`)

In a second terminal:

```powershell
cd c:\Users\com\OneDrive\Desktop\frostops
npm install
npm run dev
```

Vite proxies `/api/*` requests directly to `http://localhost:3001` (`vite.config.ts`). If the backend is stopped, the frontend gracefully falls back to standalone demo mode.

---

## API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check, region, storage mode (`dynamodb` / `local-json`), and Gemini status |
| `GET` | `/api/incidents` | Load persisted custom logs, resolved statuses, and post-mortems on page refresh |
| `POST` | `/api/analyze` | Analyze a raw CloudWatch log or existing log entry via Gemini API (fallback built in) |
| `POST` | `/api/resolve` | Persist `RESOLVED` state, resolved log entry, and post-mortem data |
| `POST` | `/api/reset` | Reset stored demo incidents back to clean state |

---

## Deploying to AWS (Production Hackathon Stack)

### 1. Create DynamoDB Table (`ap-south-1`)

- Table name: `frostops-incidents`
- Partition key: `id` (String)
- Capacity mode: **On-demand**

### 2. Deploy Backend to AWS Lambda + API Gateway

1. Build the backend bundle:
   ```powershell
   cd backend
   npm run build
   ```
2. Zip `dist/`, `node_modules/`, and `package.json`, then upload to an **AWS Lambda** function (Node.js 20.x runtime, region `ap-south-1`):
   - Handler: `dist/lambdaHandler.handler`
   - IAM Execution Role: attach `AmazonDynamoDBFullAccess` (or scoped `dynamodb:GetItem`, `PutItem`, `Scan`, `DeleteItem` on `frostops-incidents`)
   - Environment variables:
     - `GEMINI_API_KEY=<your-key>` (optional)
     - `AWS_REGION=ap-south-1`
     - `DYNAMODB_TABLE_NAME=frostops-incidents`
     - `STORAGE_MODE=dynamodb`
3. Attach an **API Gateway HTTP API (v2)** with routes:
   - `GET /api/health`
   - `GET /api/incidents`
   - `POST /api/analyze`
   - `POST /api/resolve`
   - `POST /api/reset`
   Enable CORS on the HTTP API stage and copy the invoke URL (e.g. `https://xxxx.execute-api.ap-south-1.amazonaws.com`).

### 3. Deploy Frontend to AWS Amplify

1. Push the repository to GitHub / GitLab.
2. In **AWS Amplify Console** (`ap-south-1`), connect the repo and select the root folder.
3. Add environment variable in Amplify:
   - `VITE_API_BASE_URL=https://xxxx.execute-api.ap-south-1.amazonaws.com`
4. Build settings:
   - Build command: `npm run build`
   - Output directory: `dist`
5. Deploy — Amplify serves FrostOps over CloudFront globally!
