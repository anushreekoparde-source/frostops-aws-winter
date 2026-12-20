import { Layers, RotateCcw, Shield, Snowflake, Zap } from 'lucide-react';

interface NavbarProps {
  spikeActive: boolean;
  onSimulateSpike: () => void;
  onResetDemo: () => void;
  onOpenArchitecture: () => void;
  activeIncidents: number;
}

export function Navbar({
  spikeActive,
  onSimulateSpike,
  onResetDemo,
  onOpenArchitecture,
  activeIncidents,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand + Region Status */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-2.5">
            <div className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-400/30 bg-gradient-to-br from-cyan-500/20 to-blue-600/20 shadow-[0_0_20px_rgba(34,211,238,0.18)]">
              <Shield className="h-5 w-5 text-cyan-300" strokeWidth={1.8} />
              <Snowflake
                className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-slate-950 text-sky-300"
                strokeWidth={2.2}
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold tracking-tight text-white">
                  Frost<span className="text-cyan-400">Ops</span>
                </span>
                <span className="hidden rounded border border-slate-700/80 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-slate-400 sm:inline-block">
                  SRE v2.4
                </span>
              </div>
              <p className="hidden text-[11px] leading-none text-slate-400 sm:block">
                AI Cloud Cost &amp; Winter Traffic Auto-Guardian
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-300">
            <span className="relative flex h-2 w-2">
              <span
                className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                  spikeActive && activeIncidents > 0 ? 'bg-rose-400' : 'bg-emerald-400'
                }`}
              />
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${
                  spikeActive && activeIncidents > 0 ? 'bg-rose-500' : 'bg-emerald-400'
                }`}
              />
            </span>
            <span className="font-mono text-[11px] text-slate-200">
              Monitoring AWS Region: <span className="text-cyan-300">ap-south-1</span>
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenArchitecture}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-cyan-500/50 hover:bg-slate-800 hover:text-cyan-200"
          >
            <Layers className="h-3.5 w-3.5 text-cyan-400" />
            <span>AWS Architecture</span>
          </button>

          <button
            type="button"
            onClick={onSimulateSpike}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all duration-200 ${
              spikeActive
                ? 'border border-rose-500/60 bg-rose-500/15 text-rose-200 shadow-[0_0_18px_rgba(244,63,94,0.22)] hover:bg-rose-500/25'
                : 'border border-amber-400/50 bg-gradient-to-r from-amber-500/20 to-rose-500/20 text-amber-100 hover:border-amber-300/70 hover:from-amber-500/30 hover:to-rose-500/30 hover:shadow-[0_0_18px_rgba(251,191,36,0.2)]'
            }`}
          >
            <Zap
              className={`h-3.5 w-3.5 ${
                spikeActive ? 'text-rose-300 animate-pulse' : 'text-amber-300'
              }`}
            />
            <span>
              {spikeActive ? 'Winter Spike Active' : 'Simulate Winter Traffic Spike'}
            </span>
          </button>

          <button
            type="button"
            onClick={onResetDemo}
            title="Reset logs and metrics to baseline"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/60 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset Demo</span>
          </button>
        </div>
      </div>
    </header>
  );
}
