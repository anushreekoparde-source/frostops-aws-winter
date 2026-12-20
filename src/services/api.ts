import { analyzeLogWithAI, parseRawLogLocally } from './aiAnalyzer';
import type {
  IncidentAnalysis,
  LogEntry,
  PostMortemRecord,
  StoredIncidentRecord,
} from '../types/frostops';

// Uses VITE_API_BASE_URL when deployed on AWS Amplify; falls back to relative /api (Vite proxy) in local dev
const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ?? '';
const API_BASE = RAW_API_BASE.replace(/\/+$/, '');

export interface BackendStatus {
  connected: boolean;
  storage?: 'dynamodb' | 'local-json' | 'browser-only';
  region?: string;
  geminiEnabled?: boolean;
}

function normalizeStorageMode(
  data: { storageMode?: string; storage?: string }
): 'dynamodb' | 'local-json' {
  if (data.storageMode === 'dynamodb' || data.storage === 'dynamodb') {
    return 'dynamodb';
  }
  return 'local-json';
}

export async function fetchHealth(): Promise<BackendStatus> {
  try {
    const res = await fetch(`${API_BASE}/api/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      storageMode?: string;
      storage?: string;
      region?: string;
      geminiEnabled?: boolean;
    };
    return {
      connected: true,
      storage: normalizeStorageMode(data),
      region: data.region || 'ap-south-1',
      geminiEnabled: Boolean(data.geminiEnabled),
    };
  } catch {
    return {
      connected: false,
      storage: 'browser-only',
      region: 'ap-south-1',
    };
  }
}

export async function fetchIncidents(): Promise<{
  status: BackendStatus;
  incidents: StoredIncidentRecord[];
}> {
  try {
    const res = await fetch(`${API_BASE}/api/incidents`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      storageMode?: string;
      storage?: string;
      region?: string;
      incidents?: StoredIncidentRecord[];
    };
    return {
      status: {
        connected: true,
        storage: normalizeStorageMode(data),
        region: data.region || 'ap-south-1',
      },
      incidents: Array.isArray(data.incidents) ? data.incidents : [],
    };
  } catch {
    return {
      status: { connected: false, storage: 'browser-only', region: 'ap-south-1' },
      incidents: [],
    };
  }
}

export async function analyzeViaApi(input: {
  rawLog?: string;
  log?: LogEntry;
}): Promise<{
  log: LogEntry;
  analysis: IncidentAnalysis;
  fromBackend: boolean;
  storage?: 'dynamodb' | 'local-json';
}> {
  try {
    const res = await fetch(`${API_BASE}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      log: LogEntry;
      analysis: IncidentAnalysis;
      storageMode?: string;
      storage?: string;
    };
    return {
      log: data.log,
      analysis: data.analysis,
      fromBackend: true,
      storage: normalizeStorageMode(data),
    };
  } catch {
    const fallbackLog = input.log ?? parseRawLogLocally(input.rawLog ?? '');
    const analysis = await analyzeLogWithAI(fallbackLog);
    return { log: fallbackLog, analysis, fromBackend: false };
  }
}

export async function persistResolution(payload: {
  incidentId: string;
  log: LogEntry;
  resolvedLog: LogEntry;
  analysis: IncidentAnalysis;
  postMortem: PostMortemRecord;
}): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/api/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function resetBackendStore(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/api/reset`, { method: 'POST' });
    return res.ok;
  } catch {
    return false;
  }
}
