import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Flame,
  HeartPulse,
  PiggyBank,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { formatINR } from '../data/mockLogs';
import type { DashboardMetrics } from '../types/frostops';

interface MetricsGridProps {
  metrics: DashboardMetrics;
  spikeActive: boolean;
}

export function MetricsGrid({ metrics, spikeActive }: MetricsGridProps) {
  const burnDelta = metrics.monthlyBurnRateINR - metrics.burnBaselineINR;
  const burnRatio = Math.min(100, Math.round((metrics.monthlyBurnRateINR / 120000) * 100));
  const isBurnElevated = burnDelta > 2000;

  const totalSavingsPotential = metrics.projectedSavingsINR + metrics.realizedSavingsINR;
  const healthStatus =
    metrics.healthScore >= 95
      ? { label: 'Optimal', color: 'text-emerald-400', bar: 'from-emerald-500 to-cyan-400' }
      : metrics.healthScore >= 80
      ? { label: 'Degraded', color: 'text-amber-400', bar: 'from-amber-500 to-yellow-400' }
      : { label: 'Critical', color: 'text-rose-400', bar: 'from-rose-500 to-amber-500' };

  return (
    <section
      aria-label="Key cloud cost and reliability metrics"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* Card 1: Monthly AWS Burn Rate */}
      <div
        className={`group relative overflow-hidden rounded-2xl border p-5 transition-all duration-300 ${
          isBurnElevated
            ? 'border-rose-500/40 bg-gradient-to-br from-slate-900/95 via-slate-900/90 to-rose-950/30 shadow-[0_0_24px_rgba(244,63,94,0.12)]'
            : 'border-slate-800/80 bg-slate-900/75 hover:border-cyan-500/35'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Monthly AWS Burn Rate
            </p>
            <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {formatINR(metrics.monthlyBurnRateINR)}
            </p>
          </div>
          <div
            className={`rounded-xl border p-2.5 ${
              isBurnElevated
                ? 'border-rose-500/30 bg-rose-500/15 text-rose-300'
                : 'border-cyan-500/25 bg-cyan-500/10 text-cyan-300'
            }`}
          >
            <Flame className="h-5 w-5" />
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span
              className={`inline-flex items-center gap-1 font-medium ${
                isBurnElevated ? 'text-rose-300' : burnDelta < 0 ? 'text-emerald-300' : 'text-slate-400'
              }`}
            >
              {isBurnElevated ? (
                <>
                  <TrendingUp className="h-3.5 w-3.5" />+{formatINR(burnDelta)} vs baseline
                </>
              ) : burnDelta < 0 ? (
                <>
                  <TrendingDown className="h-3.5 w-3.5" />
                  {formatINR(Math.abs(burnDelta))} below baseline
                </>
              ) : (
                <>
                  <Activity className="h-3.5 w-3.5 text-cyan-400" />
                  Steady baseline ({spikeActive ? 'Spike cleared' : 'Normal'})
                </>
              )}
            </span>
            <span className="font-mono text-slate-500">₹1.2L cap</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isBurnElevated
                  ? 'bg-gradient-to-r from-amber-400 to-rose-500'
                  : 'bg-gradient-to-r from-cyan-400 to-blue-500'
              }`}
              style={{ width: `${burnRatio}%` }}
            />
          </div>
        </div>
      </div>

      {/* Card 2: Projected Savings with FrostOps */}
      <div className="group relative overflow-hidden rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-slate-900/90 via-slate-900/80 to-emerald-950/20 p-5 transition-all duration-300 hover:border-emerald-400/45">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Projected Savings
            </p>
            <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-emerald-300 sm:text-3xl">
              {formatINR(metrics.projectedSavingsINR)}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-emerald-300">
            <PiggyBank className="h-5 w-5" />
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between text-[11px]">
          <span className="text-slate-400">
            {metrics.realizedSavingsINR > 0 ? (
              <span className="font-medium text-emerald-300">
                {formatINR(metrics.realizedSavingsINR)} locked in today
              </span>
            ) : (
              'Ready for one-click auto-fix'
            )}
          </span>
          <span className="rounded border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
            {formatINR(totalSavingsPotential)} total
          </span>
        </div>
      </div>

      {/* Card 3: Active Incidents */}
      <div
        className={`group relative overflow-hidden rounded-2xl border p-5 transition-all duration-300 ${
          metrics.activeIncidents > 0
            ? 'border-amber-500/35 bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-amber-950/20 hover:border-amber-400/55'
            : 'border-emerald-500/30 bg-gradient-to-br from-slate-900/90 to-emerald-950/15'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Active Incidents
            </p>
            <div className="mt-2 flex items-baseline gap-2.5">
              <p className="font-mono text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {metrics.activeIncidents}
              </p>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                  metrics.activeIncidents === 0
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : metrics.activeIncidents >= 3
                    ? 'bg-rose-500/20 text-rose-300'
                    : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {metrics.activeIncidents === 0
                  ? 'All Clear'
                  : metrics.activeIncidents >= 3
                  ? 'Spike Alert'
                  : 'Needs Review'}
              </span>
            </div>
          </div>
          <div
            className={`rounded-xl border p-2.5 ${
              metrics.activeIncidents > 0
                ? 'border-amber-500/30 bg-amber-500/15 text-amber-300'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
            }`}
          >
            {metrics.activeIncidents > 0 ? (
              <AlertTriangle className="h-5 w-5" />
            ) : (
              <CheckCircle2 className="h-5 w-5" />
            )}
          </div>
        </div>

        <p className="mt-4 text-[11px] text-slate-400">
          {metrics.activeIncidents > 0
            ? 'Select an alert in the log stream to run AI remediation.'
            : 'Zero active cost anomalies or CloudWatch errors in ap-south-1.'}
        </p>
      </div>

      {/* Card 4: System Health Score */}
      <div className="group relative overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/75 p-5 transition-all duration-300 hover:border-cyan-500/35">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              System Health Score
            </p>
            <div className="mt-2 flex items-baseline gap-2">
              <p className="font-mono text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {metrics.healthScore.toFixed(1)}%
              </p>
              <span className={`text-xs font-semibold ${healthStatus.color}`}>
                {healthStatus.label}
              </span>
            </div>
          </div>
          <div className="rounded-xl border border-sky-500/25 bg-sky-500/10 p-2.5 text-sky-300">
            <HeartPulse className="h-5 w-5" />
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
            <span>SLO Target: 99.0%</span>
            <span className="font-mono text-slate-300">ap-south-1</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${healthStatus.bar}`}
              style={{ width: `${Math.min(100, Math.max(0, metrics.healthScore))}%` }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
