import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  ScanCommand,
} from '@aws-sdk/lib-dynamodb';
import type { ResolveRequestBody, StoredIncidentRecord } from './types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_DB_PATH = process.env.AWS_LAMBDA_FUNCTION_NAME
  ? '/tmp/incidents_db.json'
  : path.join(__dirname, 'incidents_db.json');

const AWS_REGION = process.env.AWS_REGION || 'ap-south-1';
const TABLE_NAME = process.env.DYNAMODB_TABLE_NAME || 'frostops-incidents';

let hasLoggedStorageBanner = false;

function shouldUseDynamoDB(): boolean {
  const mode = (process.env.STORAGE_MODE || 'auto').toLowerCase();
  let useDynamo = false;

  if (mode === 'local') {
    useDynamo = false;
  } else if (mode === 'dynamodb') {
    useDynamo = true;
  } else {
    // Auto mode: enable DynamoDB inside AWS Lambda or when DYNAMODB_TABLE_NAME + AWS creds exist
    useDynamo = Boolean(
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
        process.env.AWS_EXECUTION_ENV ||
        (process.env.DYNAMODB_TABLE_NAME &&
          process.env.AWS_ACCESS_KEY_ID &&
          process.env.AWS_SECRET_ACCESS_KEY)
    );
  }

  if (!hasLoggedStorageBanner) {
    hasLoggedStorageBanner = true;
    if (useDynamo) {
      console.log(
        `[FrostOps Storage] Using AWS DynamoDB table "${TABLE_NAME}" in region "${AWS_REGION}" (storageMode="dynamodb")`
      );
    } else {
      console.log(
        `[FrostOps Storage] Using local JSON DB at "${LOCAL_DB_PATH}" (storageMode="local")`
      );
    }
  }

  return useDynamo;
}

let docClient: DynamoDBDocumentClient | null = null;
function getDocClient(): DynamoDBDocumentClient {
  if (!docClient) {
    const client = new DynamoDBClient({ region: AWS_REGION });
    docClient = DynamoDBDocumentClient.from(client, {
      marshallOptions: { removeUndefinedValues: true },
    });
  }
  return docClient;
}

export function getStorageMode(): 'dynamodb' | 'local-json' {
  return shouldUseDynamoDB() ? 'dynamodb' : 'local-json';
}

async function readLocalDb(): Promise<StoredIncidentRecord[]> {
  try {
    const content = await fs.readFile(LOCAL_DB_PATH, 'utf-8');
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? (parsed as StoredIncidentRecord[]) : [];
  } catch {
    return [];
  }
}

async function writeLocalDb(records: StoredIncidentRecord[]): Promise<void> {
  await fs.writeFile(LOCAL_DB_PATH, JSON.stringify(records, null, 2), 'utf-8');
}

export async function listIncidents(): Promise<StoredIncidentRecord[]> {
  if (shouldUseDynamoDB()) {
    const res = await getDocClient().send(new ScanCommand({ TableName: TABLE_NAME }));
    const items = (res.Items ?? []) as StoredIncidentRecord[];
    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  const records = await readLocalDb();
  return records.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function upsertIncident(
  record: StoredIncidentRecord
): Promise<StoredIncidentRecord> {
  if (shouldUseDynamoDB()) {
    await getDocClient().send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: record,
      })
    );
    return record;
  }

  const records = await readLocalDb();
  const idx = records.findIndex((r) => r.id === record.id);
  if (idx >= 0) {
    records[idx] = record;
  } else {
    records.unshift(record);
  }
  await writeLocalDb(records);
  return record;
}

export async function resolveIncident(
  body: ResolveRequestBody
): Promise<StoredIncidentRecord> {
  const now = new Date().toISOString();

  if (shouldUseDynamoDB()) {
    const existingRes = await getDocClient().send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { id: body.incidentId },
      })
    );
    const existing = existingRes.Item as StoredIncidentRecord | undefined;
    const baseLog = body.log ??
      existing?.log ?? {
        id: body.incidentId,
        timestamp: now,
        level: 'COST_SPIKE' as const,
        service: body.analysis?.affectedService ?? ('EC2' as const),
        logGroup: '/aws/frostops/auto-remediation/ap-south-1',
        resourceId: body.analysis?.resourceId ?? body.incidentId,
        region: AWS_REGION,
        message: 'Incident resolved via FrostOps Auto-Fix',
        payload: {},
        isActionable: true,
        resolved: true,
      };

    const updated: StoredIncidentRecord = {
      id: body.incidentId,
      log: { ...baseLog, resolved: true },
      analysis: body.analysis ?? existing?.analysis,
      resolvedLog: body.resolvedLog ?? existing?.resolvedLog,
      postMortem: body.postMortem ?? existing?.postMortem,
      resolved: true,
      updatedAt: now,
    };

    await getDocClient().send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: updated,
      })
    );
    return updated;
  }

  const records = await readLocalDb();
  const idx = records.findIndex((r) => r.id === body.incidentId);
  const existing = idx >= 0 ? records[idx] : undefined;

  const baseLog = body.log ??
    existing?.log ?? {
      id: body.incidentId,
      timestamp: now,
      level: 'COST_SPIKE' as const,
      service: body.analysis?.affectedService ?? ('EC2' as const),
      logGroup: '/aws/frostops/auto-remediation/ap-south-1',
      resourceId: body.analysis?.resourceId ?? body.incidentId,
      region: AWS_REGION,
      message: 'Incident resolved via FrostOps Auto-Fix',
      payload: {},
      isActionable: true,
      resolved: true,
    };

  const updated: StoredIncidentRecord = {
    id: body.incidentId,
    log: { ...baseLog, resolved: true },
    analysis: body.analysis ?? existing?.analysis,
    resolvedLog: body.resolvedLog ?? existing?.resolvedLog,
    postMortem: body.postMortem ?? existing?.postMortem,
    resolved: true,
    updatedAt: now,
  };

  if (idx >= 0) {
    records[idx] = updated;
  } else {
    records.unshift(updated);
  }
  await writeLocalDb(records);
  return updated;
}

export async function resetIncidents(): Promise<void> {
  if (shouldUseDynamoDB()) {
    const items = await listIncidents();
    await Promise.all(
      items.map((item) =>
        getDocClient().send(
          new DeleteCommand({
            TableName: TABLE_NAME,
            Key: { id: item.id },
          })
        )
      )
    );
    return;
  }
  await writeLocalDb([]);
}
