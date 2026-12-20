import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Briefcase,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FlaskConical,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Terminal,
  Wrench,
} from 'lucide-react';
import { formatINR } from '../data/mockLogs';
import type {
  DryRunPreview,
  IncidentAnalysis,
  LogEntry,
  PostMortemRecord,
} from '../types/frostops';

type GuardianViewMode = 'engineer' | 'manager';

interface AiGuardianPanelProps {
  selectedLog: LogEntry | null;
  analysis: IncidentAnalysis | null;
  isAnalyzing: boolean;
  isFixing: boolean;
  fixStepLabel: string;
  unresolvedIncidents: LogEntry[];
  dryRunResult: DryRunPreview | null;
  isRunningDryRun: boolean;
  postMortemRecord: PostMortemRecord | null;
  onSimulateDryRun: (log: LogEntry, analysis: IncidentAnalysis) => void;
  onApplyAutoFix: (log: LogEntry, analysis: IncidentAnalysis) => void;
  onDownloadPostMortem: (record: PostMortemRecord) => void;
  onSelectLog: (log: LogEntry) => void;
  onReanalyze: (log: LogEntry) => void;
}

const SEVERITY_STYLE = {
  LOW: 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300',
  MEDIUM: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  HIGH: 'border-orange-500/45 bg-orange-500/15 text-orange-300',
  CRITICAL: 'border-rose-500/50 bg-rose-500/20 text-rose-200',
};

export function AiGuardianPanel({
  selectedLog,
  analysis,
  isAnalyzing,
  isFixing,
  fixStepLabel,
  unresolvedIncidents,
  dryRunResult,
  isRunningDryRun,
  postMortemRecord,
  onSimulateDryRun,
  onApplyAutoFix,
  onDownloadPostMortem,
  onSelectLog,
  onReanalyze,
}: AiGuardianPanelProps) {
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<GuardianViewMode>('engineer');

  useEffect(() => {
    setCopied(false);
  }, [selectedLog?.id, analysis?.cliCommand]);

  const handleCopyCommand = async () => {
    if (!analysis?.cliCommand) return;
    try {
      await navigator.clipboard.writeText(analysis.cliCommand);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex h-full min-h-[540px] flex-col overflow-hidden rounded-2xl border border-cyan-500/25 bg-gradient-to-b from-slate-900/90 via-slate-900/80 to-slate-950/95 shadow-[0_0_32px_rgba(6,182,212,0.08)]">
      {/* Header */}
      <div className="border-b border-slate-800/80 px-4 py-3.5 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-400/35 bg-gradient-to-br from-cyan-500/25 to-blue-600/25 text-cyan-200">
              <Bot className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">AI Incident Guardian</h2>
              <p className="text-[11px] text-slate-400">
                Root-cause synthesis &amp; zero-downtime remediation
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${
                analysis?.source === 'gemini'
                  ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-700 bg-slate-800/80 text-slate-300'
              }`}
            >
              <Sparkles className="h-3 w-3" />
              {analysis?.source === 'gemini' ? 'Gemini Live' : 'SRE Engine'}
            </span>
            {selectedLog && (
              <button
                type="button"
                disabled={isAnalyzing || isFixing}
                onClick={() => onReanalyze(selectedLog)}
                title="Re-run AI analysis on selected log"
                className="rounded-lg border border-slate-700/80 bg-slate-900 p-1.5 text-slate-400 transition hover:border-cyan-500/40 hover:text-cyan-200 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>
        </div>

        {/* Feature 3: Engineer View vs Manager View Segmented Toggle */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Analysis perspective"
            className="inline-flex rounded-lg border border-slate-800 bg-slate-950/90 p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'engineer'}
              onClick={() => setViewMode('engineer')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                viewMode === 'engineer'
                  ? 'bg-cyan-500/20 text-cyan-200 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Code2 className="h-3 w-3" />
              <span>Engineer View</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'manager'}
              onClick={() => setViewMode('manager')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                viewMode === 'manager'
                  ? 'bg-emerald-500/20 text-emerald-200 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Briefcase className="h-3 w-3" />
              <span>Manager View</span>
            </button>
          </div>

          {/* Unresolved Queue */}
          {unresolvedIncidents.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {unresolvedIncidents.slice(0, 4).map((inc) => {
                const active = selectedLog?.id === inc.id;
                return (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => onSelectLog(inc)}
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition ${
                      active
                        ? 'border-rose-400/60 bg-rose-500/20 text-rose-100'
                        : 'border-slate-700/80 bg-slate-950/70 text-slate-300 hover:border-amber-400/45 hover:text-amber-200'
                    }`}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                    <span>{inc.service}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="frost-scroll flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
        {!selectedLog ? (
          <div className="flex h-full flex-col items-center justify-center py-16 text-center">
            <ShieldCheck className="mb-3 h-10 w-10 text-cyan-500/50" />
            <p className="text-sm font-semibold text-slate-200">
              Select a log event to analyze
            </p>
            <p className="mt-1 max-w-xs text-xs text-slate-400">
              Click any entry in the CloudWatch stream, paste a raw log, or simulate a winter traffic spike.
            </p>
          </div>
        ) : isAnalyzing || !analysis ? (
          <div className="space-y-4 py-8">
            <div className="flex items-center gap-2.5 text-sm font-medium text-cyan-300">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Analyzing {selectedLog.service} telemetry with FrostOps AI...</span>
            </div>
            <div className="space-y-2.5">
              <div className="h-4 w-3/4 animate-pulse rounded bg-slate-800" />
              <div className="h-3 w-full animate-pulse rounded bg-slate-800/80" />
              <div className="h-3 w-5/6 animate-pulse rounded bg-slate-800/70" />
            </div>
            <div className="h-24 animate-pulse rounded-xl border border-slate-800 bg-slate-950/70" />
          </div>
        ) : (
          <>
            {/* Incident Title + Severity */}
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${
                      selectedLog.resolved
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : SEVERITY_STYLE[analysis.severity]
                    }`}
                  >
                    {selectedLog.resolved ? 'RESOLVED' : analysis.severity}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    Confidence {analysis.confidence}%
                  </span>
                </div>
                <h3 className="mt-2 text-lg font-bold tracking-tight text-white">
                  {analysis.title}
                </h3>
              </div>
              <span className="font-mono text-[10px] text-slate-500">
                Analyzed {analysis.analyzedAt}
              </span>
            </div>

            {viewMode === 'manager' ? (
              /* MANAGER VIEW: Crisp plain-English / Hinglish summary & business impact */
              <div className="space-y-3 animate-slide-in">
                <div className="rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/35 to-slate-950/80 p-4">
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                    <Briefcase className="h-3.5 w-3.5" />
                    Plain-English / Hinglish Summary
                  </div>
                  <p className="text-sm leading-relaxed text-slate-100">
                    {analysis.managerSummary}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Monthly ₹ Saved
                    </p>
                    <p className="mt-1 font-mono text-xl font-bold text-emerald-300">
                      {formatINR(analysis.projectedSavingsINR)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {selectedLog.resolved ? 'Already locked in' : 'Ready with 1-click fix'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Downtime Risk
                    </p>
                    <p className="mt-1 text-base font-bold text-cyan-300">
                      {analysis.dryRunPreview.downtimeRisk.split('—')[0].trim()}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Rollback in {analysis.dryRunPreview.rollbackTime}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-3.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                    Business Impact
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                    {analysis.businessImpact}
                  </p>
                </div>
              </div>
            ) : (
              /* ENGINEER VIEW: Technical root cause, steps & AWS CLI command */
              <>
                <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3.5">
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Root Cause Summary
                  </div>
                  <p className="text-xs leading-relaxed text-slate-200 sm:text-[13px]">
                    {analysis.rootCauseSummary}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Affected AWS Service
                    </p>
                    <p className="mt-1 font-mono text-sm font-semibold text-white">
                      Amazon {analysis.affectedService}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-cyan-300/90">
                      {analysis.resourceId}
                    </p>
                  </div>

                  <div
                    className={`rounded-xl border p-3.5 ${
                      selectedLog.resolved
                        ? 'border-emerald-500/30 bg-emerald-950/25'
                        : analysis.estimatedExtraCostINR > 0
                        ? 'border-rose-500/30 bg-rose-950/20'
                        : 'border-slate-800 bg-slate-950/60'
                    }`}
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {selectedLog.resolved ? 'Monthly Cost Saved' : 'Estimated Extra Cost'}
                    </p>
                    <p
                      className={`mt-1 font-mono text-sm font-bold ${
                        selectedLog.resolved
                          ? 'text-emerald-300'
                          : analysis.estimatedExtraCostINR > 0
                          ? 'text-rose-300'
                          : 'text-slate-200'
                      }`}
                    >
                      {analysis.estimatedExtraCostINR > 0
                        ? `${formatINR(analysis.estimatedExtraCostINR)} / month`
                        : '₹0 / month'}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                      {analysis.dailyExtraCostINR > 0
                        ? `≈ ${formatINR(analysis.dailyExtraCostINR)} / day impact`
                        : 'Within budgeted baseline'}
                    </p>
                  </div>
                </div>

                {/* Recommended Fix + Copyable CLI */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3.5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                      <Wrench className="h-3.5 w-3.5" />
                      Recommended Fix
                    </span>
                    {analysis.healthRecoveryPct > 0 && (
                      <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                        +{analysis.healthRecoveryPct.toFixed(1)}% health recovery
                      </span>
                    )}
                  </div>

                  <p className="text-xs font-semibold text-white">
                    {analysis.recommendedFixTitle}
                  </p>

                  <ul className="mt-2 space-y-1.5">
                    {analysis.recommendedFixSteps.map((step, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-xs text-slate-300"
                      >
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-cyan-500/35 bg-cyan-500/10 font-mono text-[9px] text-cyan-300">
                          {idx + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-3 overflow-hidden rounded-lg border border-slate-800 bg-slate-950">
                    <div className="flex items-center justify-between border-b border-slate-800/80 bg-slate-900/80 px-3 py-1.5">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-slate-400">
                        <Terminal className="h-3 w-3 text-cyan-400" />
                        AWS CLI Remediation (ap-south-1)
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyCommand}
                        className="inline-flex items-center gap-1 rounded border border-slate-700/80 bg-slate-800/80 px-2 py-0.5 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
                      >
                        {copied ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" />
                            <span className="text-emerald-300">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="frost-scroll overflow-x-auto p-3 font-mono text-[11px] leading-relaxed text-emerald-300/95">
                      {analysis.cliCommand}
                    </pre>
                  </div>
                </div>
              </>
            )}

            {/* Feature 2: Dry-Run / Blast Radius Safety Preview Card */}
            {dryRunResult && (
              <div className="animate-slide-in rounded-xl border border-cyan-500/35 bg-gradient-to-br from-cyan-950/30 via-slate-950/85 to-emerald-950/25 p-3.5">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-cyan-200">
                    <FlaskConical className="h-3.5 w-3.5 text-cyan-300" />
                    Dry-Run / Blast Radius Preview
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    {dryRunResult.validationStatus}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="rounded-lg border border-slate-800/90 bg-slate-950/80 p-2.5">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">
                      Downtime Risk
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-emerald-300">
                      {dryRunResult.downtimeRisk}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-800/90 bg-slate-950/80 p-2.5">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">
                      Affected Users
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-cyan-200">
                      {dryRunResult.affectedUsers}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-800/90 bg-slate-950/80 p-2.5">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">
                      Rollback Time
                    </p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-white">
                      {dryRunResult.rollbackTime}
                    </p>
                  </div>
                </div>

                <ul className="mt-2.5 space-y-1">
                  {dryRunResult.checks.map((check, i) => (
                    <li key={i} className="flex items-center gap-1.5 text-[11px] text-slate-300">
                      <Check className="h-3 w-3 shrink-0 text-emerald-400" />
                      <span>{check}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>

      {/* Action Footer */}
      {selectedLog && analysis && (
        <div className="space-y-2 border-t border-slate-800/80 bg-slate-950/75 px-4 py-3.5 sm:px-5">
          {selectedLog.resolved ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2.5 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Auto-Fixed &amp; Logged to CloudWatch</span>
              </div>
              {postMortemRecord && (
                <button
                  type="button"
                  onClick={() => onDownloadPostMortem(postMortemRecord)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-400/50 bg-cyan-500/15 px-3.5 py-2.5 text-xs font-bold text-cyan-100 transition hover:bg-cyan-500/25"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download Post-Mortem (.md)</span>
                </button>
              )}
            </div>
          ) : selectedLog.isActionable ? (
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                disabled={isRunningDryRun || isFixing || isAnalyzing}
                onClick={() => onSimulateDryRun(selectedLog, analysis)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-400/45 bg-cyan-500/10 px-3.5 py-2.5 text-xs font-semibold text-cyan-200 transition hover:border-cyan-300/70 hover:bg-cyan-500/20 disabled:cursor-wait disabled:opacity-70"
              >
                {isRunningDryRun ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Running Pre-Flight...</span>
                  </>
                ) : (
                  <>
                    <FlaskConical className="h-3.5 w-3.5" />
                    <span>{dryRunResult ? 'Re-Run Dry-Run' : 'Simulate Dry-Run'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isFixing || isAnalyzing}
                onClick={() => onApplyAutoFix(selectedLog, analysis)}
                className="group relative flex flex-1 items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-cyan-500 via-sky-500 to-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-[0_0_24px_rgba(34,211,238,0.28)] transition hover:brightness-110 active:scale-[0.99] disabled:cursor-wait disabled:opacity-80 sm:text-sm"
              >
                {isFixing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{fixStepLabel}</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    <span>
                      Apply One-Click Auto-Fix ({formatINR(analysis.projectedSavingsINR)}/mo)
                    </span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900/70 py-2.5 text-xs font-medium text-slate-400">
              <CheckCircle2 className="h-3.5 w-3.5 text-cyan-400" />
              <span>Healthy telemetry — no remediation required</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
