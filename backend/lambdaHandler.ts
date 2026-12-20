import type {
  APIGatewayProxyEvent,
  APIGatewayProxyEventV2,
  APIGatewayProxyResult,
} from 'aws-lambda';
import { analyzeLogEntry, parseRawLogToEntry } from './analyzer.js';
import {
  getStorageMode,
  listIncidents,
  resetIncidents,
  resolveIncident,
  upsertIncident,
} from './storage.js';
import type { AnalyzeRequestBody, ResolveRequestBody } from './types.js';

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Requested-With,Accept',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
};

function respond(statusCode: number, body: unknown): APIGatewayProxyResult {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(body),
  };
}

function getMethodAndPath(event: APIGatewayProxyEvent | APIGatewayProxyEventV2): {
  method: string;
  path: string;
} {
  if ('requestContext' in event && 'http' in event.requestContext) {
    const v2 = event as APIGatewayProxyEventV2;
    return {
      method: v2.requestContext.http.method.toUpperCase(),
      path: v2.rawPath,
    };
  }
  const v1 = event as APIGatewayProxyEvent;
  return {
    method: v1.httpMethod.toUpperCase(),
    path: v1.path,
  };
}

/**
 * AWS Lambda entrypoint supporting both API Gateway HTTP API (v2) and REST API (v1).
 * Environment variables:
 *   - GEMINI_API_KEY (optional; falls back to heuristic SRE engine)
 *   - AWS_REGION (default: ap-south-1)
 *   - DYNAMODB_TABLE_NAME (default: frostops-incidents)
 */
export const handler = async (
  event: APIGatewayProxyEvent | APIGatewayProxyEventV2
): Promise<APIGatewayProxyResult> => {
  const { method, path } = getMethodAndPath(event);

  if (method === 'OPTIONS') {
    return respond(200, { ok: true });
  }

  try {
    if (method === 'GET' && path.endsWith('/api/health')) {
      const mode = getStorageMode();
      return respond(200, {
        ok: true,
        service: 'frostops-lambda',
        region: process.env.AWS_REGION || 'ap-south-1',
        storage: mode,
        storageMode: mode === 'dynamodb' ? 'dynamodb' : 'local',
        tableName: mode === 'dynamodb' ? process.env.DYNAMODB_TABLE_NAME || 'frostops-incidents' : null,
        geminiEnabled: Boolean(process.env.GEMINI_API_KEY?.trim()),
        timestamp: new Date().toISOString(),
      });
    }

    if (method === 'GET' && path.endsWith('/api/incidents')) {
      const mode = getStorageMode();
      const incidents = await listIncidents();
      return respond(200, {
        storage: mode,
        storageMode: mode === 'dynamodb' ? 'dynamodb' : 'local',
        region: process.env.AWS_REGION || 'ap-south-1',
        incidents,
      });
    }

    if (method === 'POST' && path.endsWith('/api/analyze')) {
      const body = JSON.parse(event.body || '{}') as AnalyzeRequestBody;
      if (!body.rawLog && !body.log) {
        return respond(400, { error: 'Provide either rawLog or log.' });
      }
      const logEntry = body.log ?? parseRawLogToEntry(body.rawLog!);
      const analysis = await analyzeLogEntry(logEntry);
      const mode = getStorageMode();

      if (body.rawLog || logEntry.isCustom) {
        await upsertIncident({
          id: logEntry.id,
          log: logEntry,
          analysis,
          resolved: Boolean(logEntry.resolved),
          updatedAt: new Date().toISOString(),
        });
      }

      return respond(200, {
        log: logEntry,
        analysis,
        storage: mode,
        storageMode: mode === 'dynamodb' ? 'dynamodb' : 'local',
      });
    }

    if (method === 'POST' && path.endsWith('/api/resolve')) {
      const body = JSON.parse(event.body || '{}') as ResolveRequestBody;
      if (!body.incidentId) {
        return respond(400, { error: 'incidentId is required.' });
      }
      const mode = getStorageMode();
      const incident = await resolveIncident(body);
      return respond(200, {
        ok: true,
        storage: mode,
        storageMode: mode === 'dynamodb' ? 'dynamodb' : 'local',
        incident,
      });
    }

    if (method === 'POST' && path.endsWith('/api/reset')) {
      const mode = getStorageMode();
      await resetIncidents();
      return respond(200, {
        ok: true,
        storage: mode,
        storageMode: mode === 'dynamodb' ? 'dynamodb' : 'local',
      });
    }

    return respond(404, { error: `Route not found: ${method} ${path}` });
  } catch (err) {
    console.error('[FrostOps Lambda] Unhandled error:', err);
    return respond(500, { error: 'Internal server error' });
  }
};
