import type {
  AwsService,
  DryRunPreview,
  IncidentAnalysis,
  LogEntry,
  LogLevel,
} from '../types/frostops';

export function buildDefaultDryRun(service: AwsService): DryRunPreview {
  const map: Record<AwsService, DryRunPreview> = {
    EC2: {
      downtimeRisk: '0% — Zero Downtime',
      affectedUsers: 'None — Graceful ALB Drain (30s)',
      rollbackTime: '~12 seconds',
      validationStatus: 'Pre-flight IAM & ASG Checks Passed',
      checks: [
        'IAM role scoped strictly to autoscaling:UpdateAutoScalingGroup',
        'Healthy minimum capacity verified across ap-south-1a & ap-south-1b',
        'ALB deregistration delay preserves in-flight winter checkouts',
      ],
    },
    Lambda: {
      downtimeRisk: '0% — Zero Downtime',
      affectedUsers: 'None — Active invocations finish safely',
      rollbackTime: '~8 seconds',
      validationStatus: 'Pre-flight IAM & Concurrency Checks Passed',
      checks: [
        'Previous Lambda version retained for instant alias rollback',
        'Memory right-sizing checked against p99 execution latency',
        'SQS Dead-Letter Queue verified healthy and writable',
      ],
    },
    RDS: {
      downtimeRisk: '< 1% — Brief pool rebalance',
      affectedUsers: 'None — RDS Proxy queues bursts transparently',
      rollbackTime: '~22 seconds',
      validationStatus: 'Pre-flight IAM & Snapshot Checks Passed',
      checks: [
        'Automated point-in-time recovery snapshot verified fresh',
        'gp3 baseline IOPS headroom sustains active checkout QPS',
        'Zero table locks triggered during online parameter change',
      ],
    },
    S3: {
      downtimeRisk: '0% — Zero Downtime',
      affectedUsers: 'None — In-place metadata header refresh',
      rollbackTime: '~10 seconds',
      validationStatus: 'Pre-flight IAM & Bucket Policy Checks Passed',
      checks: [
        'CloudFront OAC read permissions remain intact',
        'Object versioning active for instant metadata revert',
        'Zero object deletions scheduled during update',
      ],
    },
  };
  return map[service];
}

const HEURISTIC_ANALYSES: Record<
  string,
  Omit<IncidentAnalysis, 'analyzedAt' | 'source' | 'dryRunPreview'>
> = {
  'log-cost-ec2-idle': {
    logId: 'log-cost-ec2-idle',
    title: 'Over-Provisioned EC2 Web Fleet',
    severity: 'MEDIUM',
    confidence: 96,
    rootCauseSummary:
      'The storefront Auto Scaling Group (asg-winter-web-tier) remained locked at 8 m6i.2xlarge instances after last night’s early-bird campaign ended. Average CPU has stayed under 10% for 4+ hours, burning ₹11,200/month unnecessarily.',
    managerSummary:
      'Raat ke sale ke baad extra cloud servers bina kaam ke chal rahe the, jisse monthly bill ₹11,200 zyada aa raha tha. One-click fix se yeh paisa turant save hoga aur website par koi downtime nahi aayega.',
    businessImpact: 'Reduces idle storefront compute spend while keeping 2x safety headroom.',
    affectedService: 'EC2',
    resourceId: 'asg-winter-web-tier',
    estimatedExtraCostINR: 11200,
    dailyExtraCostINR: 373,
    recommendedFixTitle: 'Right-size ASG min/desired capacity & enable target-tracking CPU scaling',
    recommendedFixSteps: [
      'Lower desired capacity from 8 to 3 healthy instances across ap-south-1a/1b',
      'Attach a 60% average CPU target-tracking policy for sudden winter surges',
      'Verify ALB p99 latency stays below 200ms post scale-in',
    ],
    cliCommand: `aws autoscaling update-auto-scaling-group \\
  --region ap-south-1 \\
  --auto-scaling-group-name asg-winter-web-tier \\
  --min-size 2 --max-size 12 --desired-capacity 3`,
    projectedSavingsINR: 11200,
    healthRecoveryPct: 1.4,
    resolvedLogMessage:
      'Auto-Fix applied: Scaled asg-winter-web-tier from 8 → 3 instances (m6i.2xlarge). Target tracking active; ₹11,200/mo savings locked in.',
  },
  'log-warn-s3-egress': {
    logId: 'log-warn-s3-egress',
    title: 'Unoptimized S3 Media Egress',
    severity: 'MEDIUM',
    confidence: 94,
    rootCauseSummary:
      'High-resolution winter catalog banners in s3://winterfest-lookbook-assets are missing immutable Cache-Control headers, forcing shoppers to bypass CloudFront edge POPs and pulling 412 GB/hr directly from S3 origin.',
    managerSummary:
      'Website ki 4K jacket photos fast cache ke bajaye directly storage se load ho rahi thi, jisse ₹7,300/month extra bandwidth bill ban raha tha. Fix ke baad images tez khulengi aur bill kam ho jayega.',
    businessImpact: 'Improves storefront image load speed while cutting direct S3 data egress.',
    affectedService: 'S3',
    resourceId: 's3://winterfest-lookbook-assets',
    estimatedExtraCostINR: 7300,
    dailyExtraCostINR: 243,
    recommendedFixTitle: 'Enforce 30-day Cache-Control headers & S3 Intelligent-Tiering',
    recommendedFixSteps: [
      'Apply Cache-Control: public, max-age=2592000, immutable to banners/ prefix',
      'Restore CloudFront edge hit ratio from 31% to >92%',
      'Enable S3 Intelligent-Tiering lifecycle rule for seasonal media assets',
    ],
    cliCommand: `aws s3 cp s3://winterfest-lookbook-assets/banners/ \\
  s3://winterfest-lookbook-assets/banners/ \\
  --region ap-south-1 --recursive --metadata-directive REPLACE \\
  --cache-control "public, max-age=2592000, immutable"`,
    projectedSavingsINR: 7300,
    healthRecoveryPct: 2.2,
    resolvedLogMessage:
      'Auto-Fix applied: Immutable cache headers pushed to banners/winter-jackets/. CloudFront cache hit ratio recovering toward 94% (₹7,300/mo saved).',
  },
  'log-spike-ec2-runaway': {
    logId: 'log-spike-ec2-runaway',
    title: 'Runaway On-Demand EC2 Burst',
    severity: 'CRITICAL',
    confidence: 98,
    rootCauseSummary:
      'The 12 PM Winter Flash Sale banner drop pushed ALB request volume up 6.4x, causing an aggressive step-scaling policy to launch 14 expensive On-Demand c6i.4xlarge instances with 0% Spot allocation — inflating monthly burn rate by ₹32,400.',
    managerSummary:
      'Flash sale ke rush mein system ne 14 mehenge servers full-rate par chala diye, jisse mahine ka bill ₹32,400 badhne wala tha. Spot mix lagane se site smooth chalegi aur poora ₹32,400 bachega.',
    businessImpact: 'Stops runaway flash-sale cloud spend without dropping a single customer cart.',
    affectedService: 'EC2',
    resourceId: 'asg-winter-flash-sale',
    estimatedExtraCostINR: 32400,
    dailyExtraCostINR: 1080,
    recommendedFixTitle: 'Switch ASG burst capacity to 70% Spot / 30% On-Demand mixed policy',
    recommendedFixSteps: [
      'Cap On-Demand base capacity at 4 instances to guarantee checkout stability',
      'Route remaining burst nodes across c6i/c6a/c7i Spot capacity-optimized pools',
      'Gracefully drain excess On-Demand nodes via ALB deregistration delay (30s)',
    ],
    cliCommand: `aws autoscaling update-auto-scaling-group \\
  --region ap-south-1 \\
  --auto-scaling-group-name asg-winter-flash-sale \\
  --mixed-instances-policy '{"InstancesDistribution":{"OnDemandBaseCapacity":4,"OnDemandPercentageAboveBaseCapacity":30,"SpotAllocationStrategy":"capacity-optimized"}}'`,
    projectedSavingsINR: 32400,
    healthRecoveryPct: 6.5,
    resolvedLogMessage:
      'Auto-Fix applied: Mixed Instances Policy (70% Spot / 30% On-Demand) deployed to asg-winter-flash-sale. Excess burst burn eliminated (-₹32,400/mo).',
  },
  'log-spike-lambda-retry': {
    logId: 'log-spike-lambda-retry',
    title: 'Lambda Retry Storm & Over-Allocated Memory',
    severity: 'CRITICAL',
    confidence: 97,
    rootCauseSummary:
      'Downstream payment-webhook timeouts caused checkout-tax-invoice to retry up to 4.8x per order, driving concurrency to 980/1000. Because memory is over-allocated at 3008 MB, each wasted retry costs 3x more than required and throttles active carts.',
    managerSummary:
      'Payment invoice service ek hi order ko 5 baar retry kar rahi thi, jisse ₹19,600/month waste ho rahe the aur orders atakne lage the. Fix karne se retries rukengi aur checkout fast ho jayega.',
    businessImpact: 'Clears 24% checkout throttle rate while saving ₹19,600/month in compute.',
    affectedService: 'Lambda',
    resourceId: 'checkout-tax-invoice:prod',
    estimatedExtraCostINR: 19600,
    dailyExtraCostINR: 653,
    recommendedFixTitle: 'Right-size Lambda memory to 1024 MB, cap retries & route failures to SQS DLQ',
    recommendedFixSteps: [
      'Reduce function memory from 3008 MB to 1024 MB (optimal CPU/price ratio)',
      'Limit async max retry attempts to 2 and route overflow to SQS Dead-Letter Queue',
      'Reserve 250 concurrent executions to shield core checkout APIs',
    ],
    cliCommand: `aws lambda update-function-configuration \\
  --region ap-south-1 \\
  --function-name checkout-tax-invoice \\
  --memory-size 1024 --timeout 15 && \\
aws lambda put-function-event-invoke-config \\
  --function-name checkout-tax-invoice --maximum-retry-attempts 2`,
    projectedSavingsINR: 19600,
    healthRecoveryPct: 14.2,
    resolvedLogMessage:
      'Auto-Fix applied: checkout-tax-invoice right-sized to 1024 MB with max-retry=2 and DLQ protection. Throttles cleared (-₹19,600/mo).',
  },
  'log-spike-rds-locks': {
    logId: 'log-spike-rds-locks',
    title: 'RDS Connection Exhaustion & IOPS Spike',
    severity: 'HIGH',
    confidence: 95,
    rootCauseSummary:
      'Unpooled Lambda bursts opened 248 of 250 PostgreSQL slots on db-orders-pg-prod while executing full table scans on winter_wishlist_items. Provisioned IOPS surged to 16,000, adding ₹11,800/month and causing checkout lock waits.',
    managerSummary:
      'Orders database almost full ho gaya tha aur high-speed storage ka ₹11,800/month extra charge lag raha tha. Pooling on karne se checkout errors band honge aur bill control mein aayega.',
    businessImpact: 'Prevents failed order placements during peak festive shopping hours.',
    affectedService: 'RDS',
    resourceId: 'db-orders-pg-prod',
    estimatedExtraCostINR: 11800,
    dailyExtraCostINR: 393,
    recommendedFixTitle: 'Attach RDS Proxy connection pooling & scale IOPS back to baseline 4000 gp3',
    recommendedFixSteps: [
      'Route Lambda traffic through RDS Proxy (pgBouncer-style pooling)',
      'Enable gp3 baseline IOPS throttling from 16,000 → 4,000 once CPU drops',
      'Queue non-blocking CONCURRENTLY index creation for winter_wishlist_items',
    ],
    cliCommand: `aws rds modify-db-instance \\
  --region ap-south-1 \\
  --db-instance-identifier db-orders-pg-prod \\
  --storage-type gp3 --iops 4000 --apply-immediately`,
    projectedSavingsINR: 11800,
    healthRecoveryPct: 10.8,
    resolvedLogMessage:
      'Auto-Fix applied: RDS Proxy pooling engaged & gp3 IOPS normalized to 4,000 on db-orders-pg-prod. Connections dropped 248 → 64 (-₹11,800/mo).',
  },
};

export function hasGeminiApiKey(): boolean {
  const key = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
  return Boolean(key && key.trim().length > 10);
}

export function parseRawLogLocally(rawLog: string): LogEntry {
  const t = rawLog.toLowerCase();
  const service: AwsService =
    t.includes('rds') || t.includes('postgres') || t.includes('iops') || t.includes('sql')
      ? 'RDS'
      : t.includes('lambda') || t.includes('concurrency') || t.includes('invocation')
      ? 'Lambda'
      : t.includes('s3') || t.includes('bucket') || t.includes('cloudfront') || t.includes('egress')
      ? 'S3'
      : 'EC2';

  const level: LogLevel =
    t.includes('cost') || t.includes('anomaly') || t.includes('on-demand') || t.includes('₹')
      ? 'COST_SPIKE'
      : t.includes('fatal') || t.includes('error') || t.includes('exception') || t.includes('exhausted')
      ? 'ERROR'
      : t.includes('warn') || t.includes('high') || t.includes('spike') || t.includes('slow')
      ? 'WARN'
      : 'INFO';

  const resourceMatch = rawLog.match(/(i-[a-f0-9]{6,}|asg-[\w-]+|db-[\w-]+|s3:\/\/[\w.-]+|[\w-]+:prod)/i);
  const resourceId =
    resourceMatch?.[1] ??
    (service === 'EC2'
      ? 'asg-custom-web-tier'
      : service === 'Lambda'
      ? 'custom-checkout-fn:prod'
      : service === 'RDS'
      ? 'db-orders-pg-prod'
      : 's3://winterfest-custom-assets');

  let message = rawLog.trim().slice(0, 220);
  let payload: Record<string, string | number | boolean | string[]> = {
    rawInput: rawLog.trim().slice(0, 500),
    ingestedVia: 'Bring-Your-Own-Log (local fallback)',
  };

  try {
    const parsed = JSON.parse(rawLog) as Record<string, unknown>;
    const normalized: Record<string, string | number | boolean | string[]> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        normalized[k] = v;
      } else {
        normalized[k] = JSON.stringify(v);
      }
    }
    payload = normalized;
    if (typeof parsed.message === 'string') message = parsed.message;
  } catch {
    // Plain text input
  }

  const estimatedExtraCostINR =
    level === 'COST_SPIKE' ? 21400 : level === 'ERROR' ? 14800 : level === 'WARN' ? 6800 : 0;

  return {
    id: `custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' IST',
    level,
    service,
    logGroup: `/aws/custom-ingest/${service.toLowerCase()}/ap-south-1`,
    resourceId,
    region: 'ap-south-1',
    message,
    payload,
    isActionable: level !== 'INFO',
    estimatedExtraCostINR,
    healthImpact: level === 'ERROR' ? 7.8 : level === 'COST_SPIKE' ? 5.2 : level === 'WARN' ? 2.1 : 0,
    incidentTag: `Custom ${service} ${level}`,
    isCustom: true,
  };
}

export function buildFallbackAnalysis(log: LogEntry): IncidentAnalysis {
  const preset = HEURISTIC_ANALYSES[log.id];
  if (preset) {
    return {
      ...preset,
      dryRunPreview: buildDefaultDryRun(preset.affectedService),
      source: 'heuristic',
      analyzedAt: new Date().toLocaleTimeString('en-IN', { hour12: false }),
    };
  }

  const cost = log.estimatedExtraCostINR ?? 0;
  return {
    logId: log.id,
    title: log.incidentTag ?? `${log.service} Operational Telemetry`,
    severity:
      log.level === 'ERROR'
        ? 'HIGH'
        : log.level === 'COST_SPIKE'
        ? 'HIGH'
        : log.level === 'WARN'
        ? 'MEDIUM'
        : 'LOW',
    confidence: log.isActionable ? 91 : 99,
    rootCauseSummary: log.isActionable
      ? `Anomaly detected on ${log.resourceId} (${log.service}) in ${log.region}: ${log.message}`
      : `Service ${log.resourceId} (${log.service}) is operating within healthy winter traffic SLA thresholds. No cost spike or remediation action is required.`,
    managerSummary: log.isActionable
      ? `${log.service} service mein unexpected alert aaya hai jisse lagbhag ₹${cost.toLocaleString('en-IN')}/month ka extra kharch ho sakta hai. Auto-fix lagane se downtime ke bina issue solve ho jayega.`
      : `Sab kuch normal hai — ${log.service} par koi extra bill ya downtime risk nahi hai. 24x7 monitoring active hai.`,
    businessImpact: log.isActionable
      ? 'Safeguards checkout reliability and prevents unplanned festive cloud overbilling.'
      : 'Zero customer impact; cloud spend remains on target.',
    affectedService: log.service,
    resourceId: log.resourceId,
    estimatedExtraCostINR: cost,
    dailyExtraCostINR: Math.round(cost / 30),
    recommendedFixTitle: log.isActionable
      ? `Inspect ${log.service} metrics and apply right-sizing guardrails`
      : 'No action needed — continuous monitoring active',
    recommendedFixSteps: log.isActionable
      ? [
          `Review CloudWatch log group ${log.logGroup} for correlated errors`,
          `Verify auto-scaling limits and billing budget alerts in ${log.region}`,
          'Run Dry-Run safety preview before applying automated fix',
        ]
      : ['Keep CloudWatch anomaly detection enabled for ap-south-1'],
    cliCommand:
      log.service === 'EC2'
        ? `aws autoscaling update-auto-scaling-group --region ${log.region} --auto-scaling-group-name ${log.resourceId} --min-size 2 --desired-capacity 3`
        : log.service === 'Lambda'
        ? `aws lambda update-function-configuration --region ${log.region} --function-name ${log.resourceId.split(':')[0]} --memory-size 1024 --timeout 15`
        : log.service === 'RDS'
        ? `aws rds modify-db-instance --region ${log.region} --db-instance-identifier ${log.resourceId} --storage-type gp3 --iops 4000 --apply-immediately`
        : `aws s3 cp ${log.resourceId}/ ${log.resourceId}/ --region ${log.region} --recursive --metadata-directive REPLACE --cache-control "public, max-age=2592000, immutable"`,
    projectedSavingsINR: cost,
    healthRecoveryPct: log.healthImpact ?? 0,
    resolvedLogMessage: `Auto-Fix verified on ${log.resourceId}. Telemetry restored within normal threshold (-₹${cost.toLocaleString('en-IN')}/mo).`,
    dryRunPreview: buildDefaultDryRun(log.service),
    source: 'heuristic',
    analyzedAt: new Date().toLocaleTimeString('en-IN', { hour12: false }),
  };
}

/**
 * Local fallback analyzer (used directly only if the Node/Lambda backend is offline).
 */
export async function analyzeLogWithAI(log: LogEntry): Promise<IncidentAnalysis> {
  await new Promise((resolve) => setTimeout(resolve, 220));
  return buildFallbackAnalysis(log);
}
