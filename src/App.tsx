import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertOctagon, CheckCircle2, Database, Download, Snowflake, X } from 'lucide-react';
import { AiGuardianPanel } from './components/AiGuardianPanel';
import { ArchitectureModal } from './components/ArchitectureModal';
import { LogStream } from './components/LogStream';
import { MetricsGrid } from './components/MetricsGrid';
import { Navbar } from './components/Navbar';
import { RawLogModal } from './components/RawLogModal';
import {
  BASELINE_BURN_INR,
  BASELINE_PROJECTED_SAVINGS_INR,
  INITIAL_LOGS,
  SPIKE_LOGS,
  formatINR,
  getFormattedTimestamp,
} from './data/mockLogs';
import {
  analyzeViaApi,
  fetchIncidents,
  persistResolution,
  resetBackendStore,
  type BackendStatus,
} from './services/api';
import { downloadPostMortemMarkdown } from './utils/postMortem';
import type {
  DashboardMetrics,
  DryRunPreview,
  IncidentAnalysis,
  LogEntry,
  PostMortemRecord,
} from './types/frostops';

export default function App() {
  const [logs, setLogs] = useState<LogEntry[]>(INITIAL_LOGS);
  const [selectedLogId, setSelectedLogId] = useState<string | null>(INITIAL_LOGS[0].id);
  const [analysis, setAnalysis] = useState<IncidentAnalysis | null>(null);
  const [analysisCache, setAnalysisCache] = useState<Record<string, IncidentAnalysis>>({});
  const [dryRunMap, setDryRunMap] = useState<Record<string, DryRunPreview>>({});
  const [postMortemMap, setPostMortemMap] = useState<Record<string, PostMortemRecord>>({});
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRunningDryRun, setIsRunningDryRun] = useState(false);
  const [isFixing, setIsFixing] = useState(false);
  const [fixStepLabel, setFixStepLabel] = useState('');
  const [spikeActive, setSpikeActive] = useState(false);
  const [isArchOpen, setIsArchOpen] = useState(false);
  const [isRawLogOpen, setIsRawLogOpen] = useState(false);
  const [backendStatus, setBackendStatus] = useState<BackendStatus>({
    connected: false,
    storage: 'browser-only',
  });
  const [toast, setToast] = useState<{ message: string; tone: 'emerald' | 'amber' } | null>(
    null
  );
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, tone: 'emerald' | 'amber' = 'emerald') => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ message, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Hydrate persisted incidents & resolved state from backend (/api/incidents) on page load
  useEffect(() => {
    let active = true;
    fetchIncidents().then(({ status, incidents }) => {
      if (!active) return;
      setBackendStatus(status);
      if (!incidents.length) return;

      const resolvedIds = new Set(incidents.filter((i) => i.resolved).map((i) => i.id));
      const newAnalyses: Record<string, IncidentAnalysis> = {};
      const newPostMortems: Record<string, PostMortemRecord> = {};
      const customAndSpikeLogs: LogEntry[] = [];
      const resolvedEntries: LogEntry[] = [];

      for (const rec of incidents) {
        if (rec.analysis) newAnalyses[rec.id] = rec.analysis;
        if (rec.postMortem) newPostMortems[rec.id] = rec.postMortem;
        if (rec.resolvedLog) resolvedEntries.push(rec.resolvedLog);
        if (
          !INITIAL_LOGS.some((l) => l.id === rec.id) &&
          (rec.log.isCustom || rec.id.startsWith('log-spike-'))
        ) {
          customAndSpikeLogs.push({ ...rec.log, resolved: rec.resolved });
        }
      }

      setAnalysisCache((prev) => ({ ...prev, ...newAnalyses }));
      setPostMortemMap((prev) => ({ ...prev, ...newPostMortems }));
      if (customAndSpikeLogs.some((l) => l.id.startsWith('log-spike-'))) {
        setSpikeActive(true);
      }

      setLogs((prev) => {
        const updatedBase = prev.map((item) =>
          resolvedIds.has(item.id) ? { ...item, resolved: true } : item
        );
        const existingIds = new Set(updatedBase.map((l) => l.id));
        const extra = customAndSpikeLogs.filter((l) => !existingIds.has(l.id));
        const uniqueResolved = resolvedEntries.filter((l) => !existingIds.has(l.id));
        return [...uniqueResolved, ...extra, ...updatedBase];
      });
    });

    return () => {
      active = false;
    };
  }, []);

  // Derive live metrics strictly from log state so cards never drift out of sync
  const metrics = useMemo<DashboardMetrics>(() => {
    const unresolved = logs.filter((log) => log.isActionable && !log.resolved);
    const resolved = logs.filter((log) => log.isActionable && log.resolved);

    const projectedSavingsINR = unresolved.reduce(
      (sum, log) => sum + (log.estimatedExtraCostINR ?? 0),
      0
    );
    const realizedSavingsINR = resolved.reduce(
      (sum, log) => sum + (log.estimatedExtraCostINR ?? 0),
      0
    );
    const totalHealthImpact = unresolved.reduce(
      (sum, log) => sum + (log.healthImpact ?? 0),
      0
    );

    const monthlyBurnRateINR =
      BASELINE_BURN_INR + (projectedSavingsINR - BASELINE_PROJECTED_SAVINGS_INR);

    const healthScore = Math.max(40, Math.min(100, Number((100 - totalHealthImpact).toFixed(1))));

    return {
      monthlyBurnRateINR,
      projectedSavingsINR,
      realizedSavingsINR,
      activeIncidents: unresolved.length,
      healthScore,
      burnBaselineINR: BASELINE_BURN_INR,
    };
  }, [logs]);

  const unresolvedIncidents = useMemo(
    () => logs.filter((log) => log.isActionable && !log.resolved),
    [logs]
  );

  const selectedLog = useMemo(
    () => logs.find((log) => log.id === selectedLogId) ?? null,
    [logs, selectedLogId]
  );

  const latestPostMortem = useMemo(() => {
    const list = Object.values(postMortemMap);
    return list.length > 0 ? list[list.length - 1] : null;
  }, [postMortemMap]);

  const runAnalysis = useCallback(
    async (log: LogEntry, forceRefresh = false) => {
      if (!forceRefresh && analysisCache[log.id]) {
        setAnalysis(analysisCache[log.id]);
        return;
      }
      setIsAnalyzing(true);
      const { analysis: result, fromBackend, storage } = await analyzeViaApi({ log });
      if (fromBackend) {
        setBackendStatus((prev) => ({
          ...prev,
          connected: true,
          storage: storage ?? prev.storage,
        }));
      }
      setAnalysisCache((prev) => ({ ...prev, [log.id]: result }));
      setAnalysis(result);
      setIsAnalyzing(false);
    },
    [analysisCache]
  );

  // Trigger initial analysis and re-run whenever selectedLogId changes
  useEffect(() => {
    if (!selectedLog) {
      setAnalysis(null);
      return;
    }
    let cancelled = false;
    const cached = analysisCache[selectedLog.id];
    if (cached) {
      setAnalysis(cached);
      setIsAnalyzing(false);
      return;
    }
    setIsAnalyzing(true);
    analyzeViaApi({ log: selectedLog }).then(({ analysis: result, fromBackend, storage }) => {
      if (cancelled) return;
      if (fromBackend) {
        setBackendStatus((prev) => ({
          ...prev,
          connected: true,
          storage: storage ?? prev.storage,
        }));
      }
      setAnalysisCache((prev) => ({ ...prev, [selectedLog.id]: result }));
      setAnalysis(result);
      setIsAnalyzing(false);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedLogId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSelectLog = useCallback((log: LogEntry) => {
    setSelectedLogId(log.id);
  }, []);

  const handleAnalyzeRawLog = useCallback(
    async (rawLog: string) => {
      const {
        log: newLog,
        analysis: newAnalysis,
        fromBackend,
        storage,
      } = await analyzeViaApi({
        rawLog,
      });
      if (fromBackend) {
        setBackendStatus((prev) => ({
          ...prev,
          connected: true,
          storage: storage ?? prev.storage,
        }));
      }
      setLogs((prev) => [newLog, ...prev]);
      setAnalysisCache((prev) => ({ ...prev, [newLog.id]: newAnalysis }));
      setSelectedLogId(newLog.id);
      setAnalysis(newAnalysis);
      showToast(
        `Analyzed custom ${newLog.service} log (${
          fromBackend ? 'via /api/analyze' : 'local fallback'
        }) — opened in AI Guardian.`,
        'emerald'
      );
    },
    [showToast]
  );

  const handleSimulateDryRun = useCallback(
    async (log: LogEntry, currentAnalysis: IncidentAnalysis) => {
      if (isRunningDryRun) return;
      setIsRunningDryRun(true);
      await new Promise((r) => setTimeout(r, 520));
      setDryRunMap((prev) => ({
        ...prev,
        [log.id]: {
          ...currentAnalysis.dryRunPreview,
          executedAt: new Date().toLocaleTimeString('en-IN', { hour12: false }),
        },
      }));
      setIsRunningDryRun(false);
      showToast(
        `Dry-Run passed for ${log.service}: 0% downtime risk verified.`,
        'emerald'
      );
    },
    [isRunningDryRun, showToast]
  );

  const handleSimulateSpike = useCallback(() => {
    if (spikeActive) {
      const next = logs.find((l) => l.id.startsWith('log-spike-') && !l.resolved);
      if (next) {
        setSelectedLogId(next.id);
        showToast('Winter Traffic Spike is already active — inspect the queued alerts.', 'amber');
      } else {
        showToast('All spike incidents have been resolved! Reset demo to replay.', 'emerald');
      }
      return;
    }

    const stampedSpikeLogs = SPIKE_LOGS.map((item, idx) => ({
      ...item,
      timestamp: getFormattedTimestamp(-idx * 6),
    }));

    setSpikeActive(true);
    setLogs((prev) => [...stampedSpikeLogs, ...prev]);
    setSelectedLogId(stampedSpikeLogs[0].id);
    showToast(
      'Winter Flash Sale Spike detected! Burn rate surged to ₹1,12,000/mo — 3 critical alerts queued.',
      'amber'
    );
  }, [logs, showToast, spikeActive]);

  const handleApplyAutoFix = useCallback(
    async (log: LogEntry, currentAnalysis: IncidentAnalysis) => {
      if (isFixing || log.resolved) return;
      setIsFixing(true);

      setFixStepLabel('Validating least-privilege IAM policy...');
      await new Promise((r) => setTimeout(r, 400));

      setFixStepLabel(`Executing ${log.service} remediation in ap-south-1...`);
      await new Promise((r) => setTimeout(r, 520));

      setFixStepLabel('Verifying CloudWatch metrics & persisting report...');
      await new Promise((r) => setTimeout(r, 380));

      const resolvedAt = getFormattedTimestamp();
      const resolvedEntry: LogEntry = {
        id: `resolved-${log.id}-${Date.now()}`,
        timestamp: resolvedAt,
        level: 'RESOLVED',
        service: log.service,
        logGroup: '/aws/frostops/auto-remediation/ap-south-1',
        resourceId: log.resourceId,
        region: log.region,
        message: currentAnalysis.resolvedLogMessage,
        payload: {
          originalLogId: log.id,
          action: currentAnalysis.recommendedFixTitle,
          monthlySavingsINR: currentAnalysis.projectedSavingsINR,
          healthRecoveryPct: currentAnalysis.healthRecoveryPct,
          executor: 'frostops-autofix-lambda',
          status: 'SUCCEEDED',
        },
        isActionable: false,
        resolved: true,
      };

      const dryRunSummary = dryRunMap[log.id] ?? currentAnalysis.dryRunPreview;
      const postMortem: PostMortemRecord = {
        incidentId: log.id,
        title: currentAnalysis.title,
        service: currentAnalysis.affectedService,
        resourceId: currentAnalysis.resourceId,
        region: log.region,
        resolvedAt,
        rootCause: currentAnalysis.rootCauseSummary,
        managerSummary: currentAnalysis.managerSummary,
        appliedCliCommand: currentAnalysis.cliCommand,
        dryRunResult: `${dryRunSummary.validationStatus} | Downtime Risk: ${dryRunSummary.downtimeRisk} | Affected Users: ${dryRunSummary.affectedUsers} | Rollback: ${dryRunSummary.rollbackTime}`,
        monthlySavedINR: currentAnalysis.projectedSavingsINR,
      };

      setLogs((prev) => [
        resolvedEntry,
        ...prev.map((item) => (item.id === log.id ? { ...item, resolved: true } : item)),
      ]);
      setPostMortemMap((prev) => ({ ...prev, [log.id]: postMortem }));

      // Persist resolved incident + post-mortem in DynamoDB / local JSON DB via /api/resolve
      const saved = await persistResolution({
        incidentId: log.id,
        log: { ...log, resolved: true },
        resolvedLog: resolvedEntry,
        analysis: currentAnalysis,
        postMortem,
      });

      setIsFixing(false);
      setFixStepLabel('');
      showToast(
        `Auto-Fixed ${log.service}! Saved ${formatINR(currentAnalysis.projectedSavingsINR)}/mo${
          saved ? ' & persisted to backend DB' : ''
        }.`,
        'emerald'
      );
    },
    [dryRunMap, isFixing, showToast]
  );

  const handleDownloadPostMortem = useCallback(
    (record: PostMortemRecord) => {
      downloadPostMortemMarkdown(record);
      showToast(`Downloaded post-mortem report for ${record.title}.`, 'emerald');
    },
    [showToast]
  );

  const handleResetDemo = useCallback(async () => {
    await resetBackendStore();
    setLogs(INITIAL_LOGS);
    setSelectedLogId(INITIAL_LOGS[0].id);
    setSpikeActive(false);
    setIsFixing(false);
    setFixStepLabel('');
    setAnalysisCache({});
    setDryRunMap({});
    setPostMortemMap({});
    showToast('Demo reset to baseline (₹48,200/mo burn rate, 2 alerts ready).', 'emerald');
  }, [showToast]);

  return (
    <div className="frost-grid-bg min-h-screen text-slate-100">
      <Navbar
        spikeActive={spikeActive}
        onSimulateSpike={handleSimulateSpike}
        onResetDemo={handleResetDemo}
        onOpenArchitecture={() => setIsArchOpen(true)}
        activeIncidents={metrics.activeIncidents}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md animate-slide-in">
          <div
            className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium shadow-2xl backdrop-blur-xl ${
              toast.tone === 'emerald'
                ? 'border-emerald-500/45 bg-slate-900/95 text-emerald-200 shadow-emerald-950/50'
                : 'border-amber-500/45 bg-slate-900/95 text-amber-100 shadow-amber-950/50'
            }`}
          >
            {toast.tone === 'emerald' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            )}
            <span className="leading-relaxed">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="ml-1 rounded p-0.5 text-slate-400 transition hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
        {/* Live Winter Flash Sale Alert Banner */}
        {spikeActive && metrics.activeIncidents > 0 && (
          <div className="animate-slide-in flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/40 bg-gradient-to-r from-rose-950/60 via-slate-900/90 to-amber-950/40 px-4 py-3 shadow-[0_0_28px_rgba(244,63,94,0.12)]">
            <div className="flex items-center gap-3">
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/20 p-2 text-rose-300">
                <AlertOctagon className="h-4.5 w-4.5 animate-pulse" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-rose-200">
                  WinterFest Traffic Surge Active · 6.4x Normal Load
                </p>
                <p className="text-xs text-slate-300">
                  {metrics.activeIncidents} unresolved incident
                  {metrics.activeIncidents === 1 ? '' : 's'} detected in{' '}
                  <span className="font-mono text-cyan-300">ap-south-1</span>. Projected waste:{' '}
                  <span className="font-mono font-semibold text-rose-300">
                    {formatINR(metrics.projectedSavingsINR)}/mo
                  </span>
                  .
                </p>
              </div>
            </div>

            {unresolvedIncidents[0] && (
              <button
                type="button"
                onClick={() => setSelectedLogId(unresolvedIncidents[0].id)}
                className="rounded-lg border border-rose-400/50 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/30"
              >
                Jump to Top Alert →
              </button>
            )}
          </div>
        )}

        {/* All Clear Celebration Banner with Post-Mortem Download */}
        {metrics.activeIncidents === 0 && (
          <div className="animate-slide-in flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-gradient-to-r from-emerald-950/50 via-slate-900/90 to-cyan-950/40 px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/15 p-2 text-emerald-300">
                <CheckCircle2 className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                  All Winter Traffic Guardrails Optimal
                </p>
                <p className="text-xs text-slate-300">
                  FrostOps locked in{' '}
                  <span className="font-mono font-semibold text-emerald-300">
                    {formatINR(metrics.realizedSavingsINR)}/mo
                  </span>{' '}
                  in verified AWS savings with 100.0% system health score.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {latestPostMortem && (
                <button
                  type="button"
                  onClick={() => handleDownloadPostMortem(latestPostMortem)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-500/25"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download Post-Mortem (.md)</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleResetDemo}
                className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/25"
              >
                Replay Demo
              </button>
            </div>
          </div>
        )}

        {/* Metrics Overview Grid (4 cards) */}
        <MetricsGrid metrics={metrics} spikeActive={spikeActive} />

        {/* Main Split Layout */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <LogStream
              logs={logs}
              selectedLogId={selectedLogId}
              onSelectLog={handleSelectLog}
              onOpenRawLogModal={() => setIsRawLogOpen(true)}
            />
          </div>
          <div className="lg:col-span-5">
            <AiGuardianPanel
              selectedLog={selectedLog}
              analysis={analysis}
              isAnalyzing={isAnalyzing}
              isFixing={isFixing}
              fixStepLabel={fixStepLabel}
              unresolvedIncidents={unresolvedIncidents}
              dryRunResult={selectedLog ? dryRunMap[selectedLog.id] ?? null : null}
              isRunningDryRun={isRunningDryRun}
              postMortemRecord={
                selectedLog ? postMortemMap[selectedLog.id] ?? null : null
              }
              onSimulateDryRun={handleSimulateDryRun}
              onApplyAutoFix={handleApplyAutoFix}
              onDownloadPostMortem={handleDownloadPostMortem}
              onSelectLog={handleSelectLog}
              onReanalyze={(log) => runAnalysis(log, true)}
            />
          </div>
        </section>

        {/* Subtle Footer with Live Backend Persistence Status */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-4 text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5">
            <Snowflake className="h-3.5 w-3.5 text-cyan-500/70" />
            <span>FrostOps · Automated Cloud FinOps &amp; Incident Remediation</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[10px]">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${
                backendStatus.connected
                  ? backendStatus.storage === 'dynamodb'
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                    : 'border-cyan-500/35 bg-cyan-500/10 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              <Database className="h-3 w-3" />
              {backendStatus.connected
                ? backendStatus.storage === 'dynamodb'
                  ? `AWS DynamoDB Connected (${backendStatus.region || 'ap-south-1'})`
                  : 'API Connected (Local JSON DB)'
                : 'Standalone Demo Mode'}
            </span>
            <span>Region: ap-south-1</span>
            <span>·</span>
            <button
              type="button"
              onClick={() => setIsArchOpen(true)}
              className="text-cyan-400 transition hover:text-cyan-300"
            >
              View AWS Architecture
            </button>
          </div>
        </footer>
      </main>

      <ArchitectureModal isOpen={isArchOpen} onClose={() => setIsArchOpen(false)} />
      <RawLogModal
        isOpen={isRawLogOpen}
        onClose={() => setIsRawLogOpen(false)}
        onAnalyzeRawLog={handleAnalyzeRawLog}
        backendConnected={backendStatus.connected}
      />
    </div>
  );
}
