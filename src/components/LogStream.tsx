import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cpu,
  Database,
  FileCode2,
  HardDrive,
  Search,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import { formatINR } from '../data/mockLogs';
import type { AwsService, LogEntry, LogLevel } from '../types/frostops';

type FilterOption = 'ALL' | Exclude<LogLevel, 'RESOLVED'>;

interface LogStreamProps {
  logs: LogEntry[];
  selectedLogId: string | null;
  onSelectLog: (log: LogEntry) => void;
  onOpenRawLogModal: () => void;
}

const LEVEL_STYLES: Record<
  LogLevel,
  { badge: string; border: string; dot: string }
> = {
  INFO: {
    badge: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
    border: 'border-l-cyan-500/50',
    dot: 'bg-cyan-400',
  },
  WARN: {
    badge: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
    border: 'border-l-amber-400',
    dot: 'bg-amber-400',
  },
  ERROR: {
    badge: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
    border: 'border-l-rose-500',
    dot: 'bg-rose-500',
  },
  COST_SPIKE: {
    badge: 'border-fuchsia-400/40 bg-rose-500/15 text-rose-200',
    border: 'border-l-rose-400',
    dot: 'bg-rose-400',
  },
  RESOLVED: {
    badge: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    border: 'border-l-emerald-400',
    dot: 'bg-emerald-400',
  },
};

function ServiceIcon({ service }: { service: AwsService }) {
  switch (service) {
    case 'EC2':
      return <Cpu className="h-3.5 w-3.5 text-sky-300" />;
    case 'Lambda':
      return <Zap className="h-3.5 w-3.5 text-amber-300" />;
    case 'RDS':
      return <Database className="h-3.5 w-3.5 text-indigo-300" />;
    case 'S3':
      return <HardDrive className="h-3.5 w-3.5 text-emerald-300" />;
  }
}

const FILTERS: FilterOption[] = ['ALL', 'INFO', 'WARN', 'ERROR', 'COST_SPIKE'];

export function LogStream({
  logs,
  selectedLogId,
  onSelectLog,
  onOpenRawLogModal,
}: LogStreamProps) {
  const [activeFilter, setActiveFilter] = useState<FilterOption>('ALL');
  const [serviceFilter, setServiceFilter] = useState<'ALL' | AwsService>('ALL');
  const [query, setQuery] = useState('');
  const [expandedJsonId, setExpandedJsonId] = useState<string | null>(null);

  const filteredLogs = logs.filter((log) => {
    const matchesLevel = activeFilter === 'ALL' || log.level === activeFilter;
    const matchesService = serviceFilter === 'ALL' || log.service === serviceFilter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      log.message.toLowerCase().includes(q) ||
      log.resourceId.toLowerCase().includes(q) ||
      log.service.toLowerCase().includes(q) ||
      log.logGroup.toLowerCase().includes(q);
    return matchesLevel && matchesService && matchesQuery;
  });

  const countFor = (level: FilterOption) =>
    level === 'ALL' ? logs.length : logs.filter((l) => l.level === level).length;

  return (
    <div className="flex h-full min-h-[540px] flex-col overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 backdrop-blur-sm">
      {/* Header */}
      <div className="border-b border-slate-800/80 px-4 py-3.5 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg border border-cyan-500/25 bg-cyan-500/10 p-1.5 text-cyan-300">
              <Terminal className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                Live CloudWatch &amp; Billing Log Stream
              </h2>
              <p className="text-[11px] text-slate-400">
                Click any entry to inspect root cause in AI Incident Guardian
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenRawLogModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 transition hover:border-cyan-400/70 hover:bg-cyan-500/25"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              <span>Paste Raw Log</span>
            </button>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 font-mono text-[10px] font-medium text-emerald-300">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              LIVE · {logs.length} events
            </span>
          </div>
        </div>

        {/* Filter pills */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTERS.map((filter) => {
              const active = activeFilter === filter;
              const count = countFor(filter);
              return (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setActiveFilter(filter)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                    active
                      ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.16)]'
                      : 'border-slate-700/70 bg-slate-950/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                  }`}
                >
                  <span>{filter}</span>
                  <span
                    className={`rounded px-1 text-[10px] ${
                      active ? 'bg-cyan-400/20 text-cyan-200' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <select
            aria-label="Filter by AWS service"
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value as 'ALL' | AwsService)}
            className="rounded-lg border border-slate-700/80 bg-slate-950/80 px-2.5 py-1 font-mono text-[11px] text-slate-300 outline-none transition focus:border-cyan-400/60"
          >
            <option value="ALL">All Services</option>
            <option value="EC2">EC2</option>
            <option value="Lambda">Lambda</option>
            <option value="RDS">RDS</option>
            <option value="S3">S3</option>
          </select>
        </div>

        {/* Search box */}
        <div className="relative mt-2.5">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search resource ID, message, or log group..."
            className="w-full rounded-lg border border-slate-800 bg-slate-950/75 py-1.5 pl-9 pr-3 text-xs text-slate-200 placeholder:text-slate-500 outline-none transition focus:border-cyan-500/50"
          />
        </div>
      </div>

      {/* Log entries */}
      <div className="frost-scroll max-h-[600px] flex-1 space-y-2.5 overflow-y-auto p-3.5 sm:p-4">
        {filteredLogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 py-14 text-center">
            <Terminal className="mb-2 h-7 w-7 text-slate-600" />
            <p className="text-sm font-medium text-slate-400">No matching CloudWatch logs</p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing your filter or search query.
            </p>
          </div>
        ) : (
          filteredLogs.map((log) => {
            const isSelected = selectedLogId === log.id;
            const style = LEVEL_STYLES[log.level];
            const isExpanded = expandedJsonId === log.id;

            return (
              <div
                key={log.id}
                onClick={() => onSelectLog(log)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectLog(log);
                  }
                }}
                className={`animate-slide-in cursor-pointer rounded-xl border border-l-[3px] p-3.5 transition-all duration-200 ${
                  style.border
                } ${
                  isSelected
                    ? 'border-cyan-400/60 bg-slate-800/90 shadow-[0_0_20px_rgba(34,211,238,0.12)]'
                    : 'border-slate-800/80 bg-slate-950/65 hover:border-slate-700 hover:bg-slate-900/90'
                }`}
              >
                {/* Row top meta */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${style.badge}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                      {log.level}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-200">
                      <ServiceIcon service={log.service} />
                      {log.service}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      {log.resourceId}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-500">
                    {log.timestamp}
                  </span>
                </div>

                {/* Message */}
                <p className="mt-2 text-xs leading-relaxed text-slate-200">
                  {log.message}
                </p>

                {/* Bottom row: cost badge, status, JSON toggle */}
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {log.isActionable && !log.resolved && log.estimatedExtraCostINR ? (
                      <span className="rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-rose-300">
                        +{formatINR(log.estimatedExtraCostINR)}/mo risk
                      </span>
                    ) : null}

                    {log.resolved ? (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Auto-Fixed
                      </span>
                    ) : log.isActionable ? (
                      <span className="inline-flex items-center gap-1 rounded bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                        <Sparkles className="h-3 w-3" />
                        AI Fix Available
                      </span>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpandedJsonId(isExpanded ? null : log.id);
                    }}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] text-slate-400 transition hover:bg-slate-800 hover:text-cyan-300"
                  >
                    {isExpanded ? (
                      <ChevronDown className="h-3 w-3" />
                    ) : (
                      <ChevronRight className="h-3 w-3" />
                    )}
                    <span>{isExpanded ? 'Hide JSON' : 'JSON Payload'}</span>
                  </button>
                </div>

                {isExpanded && (
                  <pre
                    onClick={(e) => e.stopPropagation()}
                    className="frost-scroll mt-2.5 overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-2.5 font-mono text-[11px] leading-relaxed text-cyan-200/90"
                  >
                    {JSON.stringify(
                      {
                        logGroup: log.logGroup,
                        region: log.region,
                        resourceId: log.resourceId,
                        ...log.payload,
                      },
                      null,
                      2
                    )}
                  </pre>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
