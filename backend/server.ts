import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { analyzeLogEntry, parseRawLogToEntry } from './analyzer.js';
import {
  getStorageMode,
  listIncidents,
  resetIncidents,
  resolveIncident,
  upsertIncident,
} from './storage.js';
import type { AnalyzeRequestBody, ResolveRequestBody } from './types.js';

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  const mode = getStorageMode();
  res.json({
    ok: true,
    service: 'frostops-backend',
    region: process.env.AWS_REGION || 'ap-south-1',
    storage: mode,
    storageMode: mode === 'dynamodb' ? 'dynamodb' : 'local',
    tableName:
      mode === 'dynamodb'
        ? process.env.DYNAMODB_TABLE_NAME || 'frostops-incidents'
        : null,
    geminiEnabled: Boolean(process.env.GEMINI_API_KEY?.trim()),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/incidents', async (_req, res) => {
  try {
    const mode = getStorageMode();
    const incidents = await listIncidents();
    res.json({
      storage: mode,
      storageMode: mode === 'dynamodb' ? 'dynamodb' : 'local',
      region: process.env.AWS_REGION || 'ap-south-1',
      incidents,
    });
  } catch (err) {
    console.error('[GET /api/incidents] Error:', err);
    res.status(500).json({ error: 'Failed to load persisted incidents.' });
  }
});

app.post('/api/analyze', async (req, res) => {
  try {
    const body = req.body as AnalyzeRequestBody;
    if (!body?.rawLog && !body?.log) {
      res.status(400).json({ error: 'Provide either rawLog (string) or log (object).' });
      return;
    }

    const logEntry = body.log ?? parseRawLogToEntry(body.rawLog!);
    const analysis = await analyzeLogEntry(logEntry);

    // Persist custom pasted logs immediately so they survive refreshes
    if (body.rawLog || logEntry.isCustom) {
      await upsertIncident({
        id: logEntry.id,
        log: logEntry,
        analysis,
        resolved: Boolean(logEntry.resolved),
        updatedAt: new Date().toISOString(),
      });
    }

    res.json({
      log: logEntry,
      analysis,
      storage: getStorageMode(),
    });
  } catch (err) {
    console.error('[POST /api/analyze] Error:', err);
    res.status(500).json({ error: 'Failed to analyze log entry.' });
  }
});

app.post('/api/resolve', async (req, res) => {
  try {
    const body = req.body as ResolveRequestBody;
    if (!body?.incidentId) {
      res.status(400).json({ error: 'incidentId is required.' });
      return;
    }

    const updated = await resolveIncident(body);
    res.json({
      ok: true,
      storage: getStorageMode(),
      incident: updated,
    });
  } catch (err) {
    console.error('[POST /api/resolve] Error:', err);
    res.status(500).json({ error: 'Failed to persist resolved incident.' });
  }
});

app.post('/api/reset', async (_req, res) => {
  try {
    await resetIncidents();
    res.json({ ok: true, storage: getStorageMode() });
  } catch (err) {
    console.error('[POST /api/reset] Error:', err);
    res.status(500).json({ error: 'Failed to reset incident store.' });
  }
});

app.listen(PORT, () => {
  console.log(
    `[FrostOps Backend] Running on http://localhost:${PORT} | storage=${getStorageMode()} | gemini=${
      process.env.GEMINI_API_KEY?.trim() ? 'enabled' : 'heuristic-fallback'
    }`
  );
});
