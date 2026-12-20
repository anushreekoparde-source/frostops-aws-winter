# FrostOps — Live AWS Deployment Guide (`ap-south-1` Mumbai)

This beginner-friendly guide deploys **FrostOps** to **real AWS serverless infrastructure** (free-tier friendly):

- **Database:** Amazon DynamoDB (`frostops-incidents`)
- **Backend API:** AWS Lambda (`frostops-api`, Node.js 20.x)
- **Public HTTPS Endpoint:** Amazon API Gateway (HTTP API)
- **Frontend Hosting:** AWS Amplify (React + Vite)

> Make sure your AWS Console region selector (top-right corner) is set to **Asia Pacific (Mumbai) `ap-south-1`** for every step below.

---

## Step 1: Create DynamoDB Table (`frostops-incidents`)

1. Open **AWS Console → DynamoDB → Tables → Create table**.
2. Configure:
   - **Table name:** `frostops-incidents`
   - **Partition key:** `id` (type: **String**)
   - **Table settings:** Choose **Customize settings**
   - **Read/write capacity settings:** Select **On-demand** (pay-per-request, fits Free Tier cleanly)
3. Click **Create table** and wait ~30 seconds until status shows **Active**.

---

## Step 2: Package & Deploy AWS Lambda (`frostops-api`)

### 2A. Build `lambda-deploy.zip` on your computer

Run this in PowerShell:

```powershell
cd c:\Users\com\OneDrive\Desktop\frostops\backend
npm run package
```

This compiles TypeScript into `dist/` and bundles `dist/`, `node_modules/`, and `package.json` into:
`c:\Users\com\OneDrive\Desktop\frostops\backend\lambda-deploy.zip`

### 2B. Create the Lambda Function

1. Open **AWS Console → Lambda → Functions → Create function**.
2. Choose **Author from scratch**:
   - **Function name:** `frostops-api`
   - **Runtime:** **Node.js 20.x**
   - **Architecture:** **x86_64**
3. Click **Create function**.

### 2C. Upload Code & Set Handler

1. Under **Code source**, click **Upload from → .zip file**.
2. Select `backend/lambda-deploy.zip` and click **Save**.
3. Scroll down to **Runtime settings → Edit**:
   - **Handler:** `dist/lambdaHandler.handler`
   - Click **Save**.

### 2D. Increase Timeout (Recommended for AI Calls)

1. Go to **Configuration → General configuration → Edit**.
2. Set **Timeout** to **`30` seconds** and **Memory** to **`256` MB**.
3. Click **Save**.

### 2E. Attach DynamoDB IAM Permissions

1. Go to **Configuration → Permissions**.
2. Click the **Execution role name** link (opens IAM in a new tab).
3. Click **Add permissions → Attach policies** (or create a scoped inline policy below):
   - **Quick option:** Attach **`AmazonDynamoDBFullAccess`**
   - **Recommended least-privilege inline policy:** Click **Add permissions → Create inline policy → JSON** and paste (replace `<ACCOUNT_ID>` with your 12-digit AWS Account ID):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "dynamodb:GetItem",
        "dynamodb:PutItem",
        "dynamodb:Scan",
        "dynamodb:DeleteItem",
        "dynamodb:UpdateItem"
      ],
      "Resource": "arn:aws:dynamodb:ap-south-1:<ACCOUNT_ID>:table/frostops-incidents"
    }
  ]
}
```

4. Click **Next → Name it** `frostops-dynamodb-rw` **→ Create policy**.

### 2F. Add Environment Variables

Back in Lambda → **Configuration → Environment variables → Edit**, add:

| Key | Value |
| :--- | :--- |
| `DYNAMODB_TABLE_NAME` | `frostops-incidents` |
| `STORAGE_MODE` | `dynamodb` |
| `GEMINI_API_KEY` | `<your-gemini-api-key>` *(optional — works with built-in fallback if blank)* |

> Note: AWS Lambda automatically sets `AWS_REGION=ap-south-1` — you do not need to add it manually.

Click **Save**.

---

## Step 3: Create API Gateway HTTP API

1. Open **AWS Console → API Gateway → Create API**.
2. Find **HTTP API** and click **Build**.
3. **Add integration:**
   - Choose **Lambda**
   - Select **`frostops-api`** (`ap-south-1`)
   - **API name:** `frostops-http-api`
   - Click **Next**.
4. **Configure routes:**
   - **Method:** `ANY`
   - **Resource path:** `/api/{proxy+}`
   - **Integration target:** `frostops-api`
   - Click **Next**.
5. **Define stages:** Keep default `$default` with **Auto-deploy** enabled → Click **Next**.
6. Click **Create**.

### 3A. Enable CORS on API Gateway

1. Inside `frostops-http-api`, go to **Develop → CORS → Configure**.
2. Set:
   - **Access-Control-Allow-Origin:** `*`
   - **Access-Control-Allow-Headers:** `content-type`, `authorization`, `x-requested-with`, `accept`
   - **Access-Control-Allow-Methods:** `GET`, `POST`, `OPTIONS`
3. Click **Save**.

### 3B. Copy & Test Your Invoke URL

1. Go to **Stages** (or the API overview) and copy the **Invoke URL**, e.g.:
   ```text
   https://abc123xyz.execute-api.ap-south-1.amazonaws.com
   ```
2. Open this URL in your browser to verify live DynamoDB connection:
   ```text
   https://<api-id>.execute-api.ap-south-1.amazonaws.com/api/health
   ```
   You should see:
   ```json
   {
     "ok": true,
     "service": "frostops-lambda",
     "region": "ap-south-1",
     "storage": "dynamodb",
     "storageMode": "dynamodb",
     "tableName": "frostops-incidents"
   }
   ```

---

## Step 4: Deploy Frontend to AWS Amplify

1. Push your `frostops` project folder to a **GitHub** repository (`.env`, `node_modules`, and `lambda-deploy.zip` are already in `.gitignore`).
2. Open **AWS Console → AWS Amplify → Create new app**.
3. Choose **GitHub**, authorize, and select your repository and branch (`main`).
4. On **App settings**:
   - Confirm **Build command:** `npm run build`
   - Confirm **Output directory:** `dist`
5. Expand **Advanced settings → Environment variables → Add variable**:
   - **Key:** `VITE_API_BASE_URL`
   - **Value:** `https://<api-id>.execute-api.ap-south-1.amazonaws.com` *(no trailing slash!)*
6. Click **Next → Save and deploy**.
7. Wait ~2 minutes for Amplify to build and publish your live URL (e.g., `https://main.d123456.amplifyapp.com`).

---

## Verify Everything Is Live

Open your deployed **AWS Amplify** URL and check:

1. The footer pill shows **`AWS DynamoDB Connected (ap-south-1)`** in green (instead of `Local JSON DB`).
2. Click **Paste Raw Log** → **Load Sample EC2 Error** → **Analyze & Add to Stream**.
3. Run **Simulate Dry-Run** → **Apply One-Click Auto-Fix**.
4. Refresh the page — the resolved incident persists directly from **Amazon DynamoDB**!
5. Click **Download Post-Mortem (.md)** to export the live report.

---

## Troubleshooting

- **CORS error in browser console:** Double-check Step 3A in API Gateway (`*` origin, `GET`/`POST`/`OPTIONS`) and make sure `VITE_API_BASE_URL` has **no trailing slash**.
- **`500 Internal server error` from Lambda:** Open **Lambda → Monitor → View CloudWatch logs** to inspect the exact stack trace (most common cause is missing DynamoDB IAM permissions from Step 2E).
- **Footer shows `Local JSON DB` instead of `AWS DynamoDB Connected`:** Confirm `STORAGE_MODE=dynamodb` and `DYNAMODB_TABLE_NAME=frostops-incidents` are saved under Lambda environment variables and redeploy/refresh.
