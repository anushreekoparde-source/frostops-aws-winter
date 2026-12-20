import { useState } from 'react';
import {
  FileCode2,
  Loader2,
  Server,
  Sparkles,
  X,
} from 'lucide-react';

interface RawLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAnalyzeRawLog: (rawLog: string) => Promise<void>;
  backendConnected: boolean;
}

const SAMPLE_EC2_ERROR = JSON.stringify(
  {
    timestamp: '2026-12-20T12:04:19Z',
    level: 'COST_SPIKE',
    service: 'EC2',
    region: 'ap-south-1',
    autoScalingGroup: 'asg-checkout-promo-surge',
    instanceType: 'm6i.4xlarge',
    launchedOnDemand: 10,
    avgCpuPercent: 14.2,
    spotAllocationPercent: 0,
    message:
      'Step-scaling launched 10x On-Demand m6i.4xlarge instances after brief promo spike; avg CPU dropped to 14.2% while billing jumped +₹24,500/mo.',
  },
  null,
  2
);

const SAMPLE_RDS_ERROR = JSON.stringify(
  {
    timestamp: '2026-12-20T12:05:02Z',
    level: 'ERROR',
    service: 'RDS',
    region: 'ap-south-1',
    dbInstanceIdentifier: 'db-orders-pg-prod',
    sqlState: '53300',
    activeConnections: 249,
    maxConnections: 250,
    provisionedIops: 14000,
    message:
      'FATAL: remaining connection slots are reserved for non-replication superuser connections. Provisioned IOPS spike causing ₹14,800/mo excess billing.',
  },
  null,
  2
);

export function RawLogModal({
  isOpen,
  onClose,
  onAnalyzeRawLog,
  backendConnected,
}: RawLogModalProps) {
  const [rawText, setRawText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim()) {
      setError('Please paste a CloudWatch JSON or text error log first.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onAnalyzeRawLog(rawText.trim());
      setRawText('');
      onClose();
    } catch {
      setError('Could not analyze the log entry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="raw-log-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in w-full max-w-2xl overflow-hidden rounded-2xl border border-cyan-500/35 bg-slate-900 shadow-[0_24px_80px_rgba(0,0,0,0.65)]"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/15 text-cyan-300">
              <FileCode2 className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 id="raw-log-modal-title" className="text-base font-bold text-white">
                Bring Your Own Log — AI Analyzer
              </h2>
              <p className="text-xs text-slate-400">
                Paste any AWS CloudWatch JSON or plain-text error log to diagnose instantly
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close raw log modal"
            className="rounded-lg border border-slate-700/80 bg-slate-800/80 p-1.5 text-slate-400 transition hover:border-slate-500 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {/* Quick sample loaders + backend status */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setRawText(SAMPLE_EC2_ERROR);
                  setError(null);
                }}
                className="rounded-lg border border-slate-700/80 bg-slate-950/80 px-2.5 py-1.5 text-[11px] font-medium text-cyan-200 transition hover:border-cyan-400/50 hover:bg-slate-800"
              >
                Load Sample EC2 Error
              </button>
              <button
                type="button"
                onClick={() => {
                  setRawText(SAMPLE_RDS_ERROR);
                  setError(null);
                }}
                className="rounded-lg border border-slate-700/80 bg-slate-950/80 px-2.5 py-1.5 text-[11px] font-medium text-indigo-200 transition hover:border-indigo-400/50 hover:bg-slate-800"
              >
                Load Sample RDS Error
              </button>
            </div>

            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                backendConnected
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
              }`}
            >
              <Server className="h-3 w-3" />
              {backendConnected ? 'POST /api/analyze Live' : 'Local Fallback Active'}
            </span>
          </div>

          {/* Textarea */}
          <div>
            <textarea
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                if (error) setError(null);
              }}
              rows={9}
              placeholder='Paste CloudWatch JSON or text here, e.g. {"service":"RDS","message":"remaining connection slots exhausted"}...'
              className="frost-scroll w-full rounded-xl border border-slate-700/80 bg-slate-950 p-3.5 font-mono text-xs leading-relaxed text-cyan-100 placeholder:text-slate-500 outline-none transition focus:border-cyan-400/60"
            />
            {error && <p className="mt-1.5 text-xs font-medium text-rose-300">{error}</p>}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-800 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700/80 bg-slate-800/70 px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.22)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-75"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Analyzing with FrostOps AI...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Analyze &amp; Add to Stream</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
