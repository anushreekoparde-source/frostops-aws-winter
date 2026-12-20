import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Cpu,
  Database,
  Globe,
  Layers,
  ShieldCheck,
  Sparkles,
  Workflow,
  X,
} from 'lucide-react';

interface ArchitectureModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ArchNode {
  id: string;
  name: string;
  awsService: string;
  layer: string;
  role: string;
  winterBenefit: string;
  pricing: string;
  color: string;
  icon: typeof Globe;
}

const ARCH_NODES: ArchNode[] = [
  {
    id: 'amplify',
    name: 'FrostOps Console',
    awsService: 'AWS Amplify',
    layer: 'Presentation Layer',
    role: 'Hosts the React + Vite + TypeScript dashboard globally over CloudFront CDN with instant CI/CD previews.',
    winterBenefit: 'Serves SRE teams with <50ms TTFB even when EC2 origin tiers experience flash-sale pressure.',
    pricing: 'Pay-per-build & bandwidth (Free tier friendly)',
    color: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300',
    icon: Globe,
  },
  {
    id: 'cloudwatch',
    name: 'Telemetry & Cost Stream',
    awsService: 'Amazon CloudWatch',
    layer: 'Observability Layer',
    role: 'Aggregates real-time EC2, Lambda, RDS, and S3 logs plus Cost Anomaly alarms in region ap-south-1.',
    winterBenefit: 'Metric Filters detect retry storms, CPU spikes, and runaway egress in under 30 seconds.',
    pricing: 'Ingestion per GB + alarm metrics',
    color: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
    icon: Activity,
  },
  {
    id: 'eventbridge',
    name: 'Incident Router',
    awsService: 'Amazon EventBridge',
    layer: 'Event Orchestration',
    role: 'Subscribes to CloudWatch anomaly events and AWS Cost Explorer budget thresholds to trigger workflows.',
    winterBenefit: 'Decouples alert surges from remediation runners so zero critical alerts are dropped.',
    pricing: '$1.00 per million custom events',
    color: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
    icon: Workflow,
  },
  {
    id: 'lambda',
    name: 'AI Auto-Fix Engine',
    awsService: 'AWS Lambda',
    layer: 'Serverless Compute',
    role: 'Invokes Gemini / Amazon Bedrock to diagnose root causes and executes least-privilege IAM remediation CLI calls.',
    winterBenefit: 'Scales from 0 to 1,000 concurrent incident handlers during festive drops with zero idle servers.',
    pricing: '1M free requests/month',
    color: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    icon: Cpu,
  },
  {
    id: 'dynamodb',
    name: 'Audit & Savings Ledger',
    awsService: 'Amazon DynamoDB',
    layer: 'State Persistence',
    role: 'Stores incident history, AI root-cause JSON, remediation audit trails, and cumulative INR savings.',
    winterBenefit: 'Single-digit ms reads/writes under On-Demand capacity — no DB tuning required.',
    pricing: 'On-Demand pay-per-request',
    color: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-300',
    icon: Database,
  },
];

export function ArchitectureModal({ isOpen, onClose }: ArchitectureModalProps) {
  const [selectedId, setSelectedId] = useState<string>('lambda');

  if (!isOpen) return null;

  const selected = ARCH_NODES.find((n) => n.id === selectedId) ?? ARCH_NODES[0];
  const SelectedIcon = selected.icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="frostops-arch-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in frost-scroll max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-cyan-500/30 bg-slate-900 shadow-[0_24px_80px_rgba(0,0,0,0.65)]"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/15 text-cyan-300">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h2 id="frostops-arch-title" className="text-lg font-bold text-white">
                FrostOps on AWS — Reference Architecture
              </h2>
              <p className="text-xs text-slate-400">
                100% serverless, event-driven FinOps &amp; SRE automation pipeline in{' '}
                <span className="font-mono text-cyan-300">ap-south-1</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close architecture modal"
            className="rounded-lg border border-slate-700/80 bg-slate-800/80 p-1.5 text-slate-400 transition hover:border-slate-500 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Visual Flow Diagram */}
        <div className="space-y-6 p-6">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                End-to-End Automated Incident Flow (click any service to inspect)
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] text-emerald-300">
                <ShieldCheck className="h-3 w-3" />
                Least-Privilege IAM Guardrails
              </span>
            </div>

            <div className="flex flex-col items-stretch gap-2.5 lg:flex-row lg:items-center">
              {ARCH_NODES.map((node, index) => {
                const Icon = node.icon;
                const active = node.id === selectedId;
                return (
                  <div key={node.id} className="flex flex-1 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedId(node.id)}
                      className={`flex w-full flex-col items-start rounded-xl border p-3 text-left transition-all ${
                        active
                          ? 'border-cyan-400/70 bg-slate-800/95 shadow-[0_0_20px_rgba(34,211,238,0.18)]'
                          : 'border-slate-800 bg-slate-900/80 hover:border-slate-600'
                      }`}
                    >
                      <div className={`mb-2 rounded-lg border p-2 ${node.color}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                        {node.layer.split(' ')[0]}
                      </span>
                      <span className="mt-0.5 text-xs font-bold text-white">
                        {node.awsService}
                      </span>
                      <span className="mt-0.5 text-[10px] text-slate-400">
                        {node.name}
                      </span>
                    </button>

                    {index < ARCH_NODES.length - 1 && (
                      <ArrowRight className="hidden h-4 w-4 shrink-0 text-cyan-500/60 lg:block" />
                    )}
                  </div>
                );
              })}
            </div>

            {/* AI Reasoning Layer Strip */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-cyan-500/25 bg-gradient-to-r from-cyan-500/10 via-blue-500/10 to-emerald-500/10 px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs text-cyan-100">
                <Sparkles className="h-4 w-4 text-cyan-300" />
                <span>
                  <strong className="text-white">AI Analysis Layer:</strong> Gemini API (
                  <code className="font-mono text-[11px] text-cyan-300">
                    src/services/aiAnalyzer.ts
                  </code>
                  ) — drop-in compatible with Amazon Bedrock (Claude / Nova) in production.
                </span>
              </div>
              <span className="font-mono text-[10px] text-emerald-300">
                MTTR Target: &lt; 45s
              </span>
            </div>
          </div>

          {/* Selected Node Detail Card */}
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-800 bg-slate-950/60 p-5 md:grid-cols-3">
            <div className="md:col-span-2">
              <div className="flex items-center gap-2.5">
                <div className={`rounded-lg border p-2 ${selected.color}`}>
                  <SelectedIcon className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {selected.awsService}
                  </h3>
                  <p className="text-xs text-cyan-300">{selected.layer}</p>
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                {selected.role}
              </p>
            </div>

            <div className="space-y-3 rounded-lg border border-slate-800/90 bg-slate-900/70 p-3.5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                  Winter Spike Advantage
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {selected.winterBenefit}
                </p>
              </div>
              <div className="border-t border-slate-800 pt-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Cost Model
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-200">
                  {selected.pricing}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
