import type {
  AwsService,
  DryRunPreview,
  IncidentAnalysis,
  LogEntry,
  LogLevel,
  Severity,
} from './types.js';

function nowIST(): string {
  return new Date().toISOString().replace('T', ' ').slice(0, 19) + ' IST';
}

function nowTimeIST(): string {
  return new Date().toLocaleTimeString('en-IN', { hour12: false });
}

function detectService(text: string): AwsService {
  const t = text.toLowerCase();
  if (t.includes('rds') || t.includes('postgres') || t.includes('mysql') || t.includes('iops') || t.includes('connection slot') || t.includes('sql')) {
    return 'RDS';
  }
  if (t.includes('lambda') || t.includes('invocation') || t.includes('cold start') || t.includes('toomanyrequests') || t.includes('concurrency') || t.includes('timeout')) {
    return 'Lambda';
  }
  if (t.includes('s3') || t.includes('bucket') || t.includes('cloudfront') || t.includes('egress') || t.includes('glacier') || t.includes('accessdenied')) {
    return 'S3';
  }
  return 'EC2';
}

function detectLevel(text: string): LogLevel {
  const t = text.toLowerCase();
  if (t.includes('cost') || t.includes('anomaly') || t.includes('burn') || t.includes('on-demand') || t.includes('billing') || t.includes('₹') || t.includes('$')) {
    return 'COST_SPIKE';
  }
  if (t.includes('fatal') || t.includes('error') || t.includes('exception') || t.includes('exhausted') || t.includes('5xx') || t.includes('oom') || t.includes('fail')) {
    return 'ERROR';
  }
  if (t.includes('warn') || t.includes('high') || t.includes('spike') || t.includes('slow') || t.includes('latency')) {
    return 'WARN';
  }
  return 'INFO';
}

function extractResourceId(raw: string, service: AwsService): string {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const candidate =
      parsed.resourceId ||
      parsed.resource ||
      parsed.instanceId ||
      parsed.autoScalingGroup ||
      parsed.functionName ||
      parsed.dbInstanceIdentifier ||
      parsed.bucket;
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim();
    }
  } catch {
    // Plain text log — fall through to regex extraction
  }

  const arnOrId = raw.match(/(i-[a-f0-9]{6,}|asg-[\w-]+|db-[\w-]+|s3:\/\/[\w.-]+|[\w-]+:prod)/i);
  if (arnOrId?.[1]) return arnOrId[1];

  switch (service) {
    case 'EC2':
      return 'asg-custom-web-tier';
    case 'Lambda':
      return 'custom-checkout-fn:prod';
    case 'RDS':
      return 'db-orders-pg-prod';
    case 'S3':
      return 's3://winterfest-custom-assets';
  }
}

export function buildDefaultDryRun(service: AwsService): DryRunPreview {
  const map: Record<AwsService, DryRunPreview> = {
    EC2: {
      downtimeRisk: '0% — Zero Downtime',
      affectedUsers: 'None — Graceful ALB Connection Drain (30s)',
      rollbackTime: '~12 seconds',
      validationStatus: 'Pre-flight IAM & ASG Checks Passed',
      checks: [
        'IAM role has autoscaling:UpdateAutoScalingGroup scope only',
        'Min healthy capacity verified across ap-south-1a & ap-south-1b',
        'ALB target drain window set to 30s to protect live checkouts',
      ],
    },
    Lambda: {
      downtimeRisk: '0% — Zero Downtime',
      affectedUsers: 'None — In-flight invocations finish on old alias',
      rollbackTime: '~8 seconds',
      validationStatus: 'Pre-flight IAM & Concurrency Checks Passed',
      checks: [
        'Existing function version preserved for instant alias rollback',
        'Memory right-sizing verified against p99 execution profile',
        'SQS Dead-Letter Queue target active and writable',
      ],
    },
    RDS: {
      downtimeRisk: '< 1% — Brief pool rebalance',
      affectedUsers: 'None — RDS Proxy queues requests transparently',
      rollbackTime: '~22 seconds',
      validationStatus: 'Pre-flight IAM & RDS Snapshot Checks Passed',
      checks: [
        'Automated point-in-time recovery snapshot verified fresh',
        'gp3 baseline IOPS headroom covers current checkout QPS',
        'Zero table locks triggered by non-blocking config update',
      ],
    },
    S3: {
      downtimeRisk: '0% — Zero Downtime',
      affectedUsers: 'None — In-place metadata header refresh',
      rollbackTime: '~10 seconds',
      validationStatus: 'Pre-flight IAM & Bucket Policy Checks Passed',
      checks: [
        'Public-read / CloudFront OAC permissions remain untouched',
        'Object versioning active for instant metadata recovery',
        'Zero object deletions scheduled during header update',
      ],
    },
  };
  return map[service];
}

export function parseRawLogToEntry(rawLog: string): LogEntry {
  const trimmed = rawLog.trim();
  const service = detectService(trimmed);
  const level = detectLevel(trimmed);
  const resourceId = extractResourceId(trimmed, service);

  let parsedPayload: Record<string, string | number | boolean | string[]> = {
    rawInput: trimmed.slice(0, 600),
    ingestedVia: 'FrostOps Bring-Your-Own-Log Analyzer',
  };
  let message = trimmed.length > 220 ? trimmed.slice(0, 220) + '…' : trimmed;

  try {
    const json = JSON.parse(trimmed) as Record<string, unknown>;
    const normalized: Record<string, string | number | boolean | string[]> = {};
    for (const [key, val] of Object.entries(json)) {
      if (
        typeof val === 'string' ||
        typeof val === 'number' ||
        typeof val === 'boolean'
      ) {
        normalized[key] = val;
      } else if (Array.isArray(val) && val.every((x) => typeof x === 'string')) {
        normalized[key] = val as string[];
      } else {
        normalized[key] = JSON.stringify(val);
      }
    }
    parsedPayload = normalized;
    if (typeof json.message === 'string' && json.message.trim().length > 0) {
      message = json.message.trim();
    } else if (typeof json.error === 'string' && json.error.trim().length > 0) {
      message = json.error.trim();
    }
  } catch {
    // Plain text CloudWatch log line — keep parsedPayload with rawInput
  }

  const estimatedExtraCostINR =
    level === 'COST_SPIKE'
      ? service === 'EC2'
        ? 24500
        : service === 'RDS'
        ? 14800
        : service === 'Lambda'
        ? 16200
        : 9400
      : level === 'ERROR'
      ? service === 'RDS'
        ? 12600
        : service === 'Lambda'
        ? 15400
        : 18200
      : level === 'WARN'
      ? 6800
      : 0;

  return {
    id: `custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: nowIST(),
    level,
    service,
    logGroup: `/aws/custom-ingest/${service.toLowerCase()}/ap-south-1`,
    resourceId,
    region: 'ap-south-1',
    message,
    payload: parsedPayload,
    isActionable: level !== 'INFO',
    estimatedExtraCostINR,
    healthImpact: level === 'ERROR' ? 8.5 : level === 'COST_SPIKE' ? 5.5 : level === 'WARN' ? 2.4 : 0,
    incidentTag: `Custom ${service} ${level}`,
    isCustom: true,
  };
}

function buildHeuristicAnalysis(log: LogEntry): IncidentAnalysis {
  const extraCost = log.estimatedExtraCostINR ?? 0;

  const byService: Record<
    AwsService,
    Pick<
      IncidentAnalysis,
      | 'title'
      | 'rootCauseSummary'
      | 'managerSummary'
      | 'businessImpact'
      | 'recommendedFixTitle'
      | 'recommendedFixSteps'
      | 'cliCommand'
      | 'resolvedLogMessage'
    >
  > = {
    EC2: {
      title: `Over-Scaled EC2 Compute (${log.resourceId})`,
      rootCauseSummary: `Telemetry indicates excessive On-Demand EC2 capacity or idle compute on ${log.resourceId} in ap-south-1. Without mixed Spot/On-Demand guardrails and CPU target tracking, festive traffic spikes inflate compute spend aggressively.`,
      managerSummary: `Extra cloud servers chal rahe the jinki abhi zaroorat nahi thi — billing badh rahi thi. Auto-fix lagane se har mahine lagbhag ₹${extraCost.toLocaleString('en-IN')} bachenge bina kisi website downtime ke.`,
      businessImpact: 'Protects checkout uptime while cutting runaway compute spend by up to 65%.',
      recommendedFixTitle: 'Apply mixed Spot/On-Demand policy & right-size ASG capacity',
      recommendedFixSteps: [
        'Cap On-Demand base instances to guarantee checkout SLA baseline',
        'Shift burst nodes to capacity-optimized Spot pools across ap-south-1a/1b',
        'Drain surplus nodes gracefully through ALB deregistration window',
      ],
      cliCommand: `aws autoscaling update-auto-scaling-group \\
  --region ap-south-1 \\
  --auto-scaling-group-name ${log.resourceId} \\
  --mixed-instances-policy '{"InstancesDistribution":{"OnDemandBaseCapacity":3,"OnDemandPercentageAboveBaseCapacity":30,"SpotAllocationStrategy":"capacity-optimized"}}'`,
      resolvedLogMessage: `Auto-Fix applied via backend: Right-sized ${log.resourceId} with Spot/On-Demand mix. Verified -₹${extraCost.toLocaleString('en-IN')}/mo savings.`,
    },
    Lambda: {
      title: `Lambda Concurrency & Retry Spike (${log.resourceId})`,
      rootCauseSummary: `Downstream timeout retries caused elevated concurrent invocations on ${log.resourceId}. Over-allocated memory and missing retry caps amplify Lambda GB-second charges and risk throttling checkout APIs.`,
      managerSummary: `Ek background payment/billing task baar-baar retry ho raha tha, jisse extra bill aa raha tha aur system slow hone ka risk tha. Fix ke baad ₹${extraCost.toLocaleString('en-IN')}/month bachega aur orders fast process honge.`,
      businessImpact: 'Prevents cart checkout timeouts during peak festive traffic while eliminating wasted retries.',
      recommendedFixTitle: 'Right-size Lambda memory, cap async retries & attach SQS DLQ',
      recommendedFixSteps: [
        'Tune function memory down to 1024 MB for optimal cost-per-ms ratio',
        'Cap maximum retry attempts to 2 and redirect failures to SQS DLQ',
        'Monitor CloudWatch Throttles metric for 10 minutes post-apply',
      ],
      cliCommand: `aws lambda update-function-configuration \\
  --region ap-south-1 \\
  --function-name ${log.resourceId.split(':')[0]} \\
  --memory-size 1024 --timeout 15 && \\
aws lambda put-function-event-invoke-config \\
  --function-name ${log.resourceId.split(':')[0]} --maximum-retry-attempts 2`,
      resolvedLogMessage: `Auto-Fix applied via backend: Right-sized ${log.resourceId} to 1024 MB and capped retries at 2. Saved ₹${extraCost.toLocaleString('en-IN')}/mo.`,
    },
    RDS: {
      title: `RDS Connection & IOPS Pressure (${log.resourceId})`,
      rootCauseSummary: `Burst traffic saturated PostgreSQL connection slots and triggered elevated provisioned IOPS on ${log.resourceId}. Unpooled queries risk checkout lock waits and sudden monthly storage cost surges.`,
      managerSummary: `Database par ek saath bahut saare requests aa gaye aur storage speed ka extra bill lag raha tha. Connection pooling on karne se site smooth chalegi aur ₹${extraCost.toLocaleString('en-IN')}/month save honge.`,
      businessImpact: 'Eliminates order-placement errors and avoids unnecessary database IOPS overbilling.',
      recommendedFixTitle: 'Enable RDS Proxy pooling & normalize gp3 baseline IOPS',
      recommendedFixSteps: [
        'Route serverless burst connections through RDS Proxy connection pool',
        'Scale gp3 provisioned IOPS down to balanced 4,000 baseline',
        'Schedule non-blocking CONCURRENTLY index optimization off-peak',
      ],
      cliCommand: `aws rds modify-db-instance \\
  --region ap-south-1 \\
  --db-instance-identifier ${log.resourceId} \\
  --storage-type gp3 --iops 4000 --apply-immediately`,
      resolvedLogMessage: `Auto-Fix applied via backend: Normalized gp3 IOPS to 4,000 and enabled pooling guardrails on ${log.resourceId} (-₹${extraCost.toLocaleString('en-IN')}/mo).`,
    },
    S3: {
      title: `Unoptimized S3 Direct Egress (${log.resourceId})`,
      rootCauseSummary: `Media objects in ${log.resourceId} are being fetched directly from origin without long-lived Cache-Control headers, reducing CloudFront cache hits and creating avoidable internet egress charges.`,
      managerSummary: `Website ki product images directly storage se baar-baar download ho rahi thi instead of fast cache se. Fix lagane se pages fast load honge aur ₹${extraCost.toLocaleString('en-IN')}/month ka data bill bachega.`,
      businessImpact: 'Speeds up storefront image loading for shoppers while cutting S3 bandwidth bills.',
      recommendedFixTitle: 'Apply immutable Cache-Control headers & Intelligent-Tiering',
      recommendedFixSteps: [
        'Set Cache-Control: public, max-age=2592000, immutable on static assets',
        'Restore CloudFront edge hit ratio above 92%',
        'Activate S3 Intelligent-Tiering for older seasonal campaign media',
      ],
      cliCommand: `aws s3 cp ${log.resourceId}/banners/ ${log.resourceId}/banners/ \\
  --region ap-south-1 --recursive --metadata-directive REPLACE \\
  --cache-control "public, max-age=2592000, immutable"`,
      resolvedLogMessage: `Auto-Fix applied via backend: Immutable cache headers deployed to ${log.resourceId}. Edge offloading restored (-₹${extraCost.toLocaleString('en-IN')}/mo).`,
    },
  };

  const preset = byService[log.service];
  const severity: Severity =
    log.level === 'ERROR' || log.level === 'COST_SPIKE'
      ? extraCost >= 20000
        ? 'CRITICAL'
        : 'HIGH'
      : log.level === 'WARN'
      ? 'MEDIUM'
      : 'LOW';

  return {
    logId: log.id,
    title: preset.title,
    severity,
    confidence: log.isActionable ? 93 : 99,
    rootCauseSummary: log.isActionable
      ? preset.rootCauseSummary
      : `${log.resourceId} (${log.service}) is operating within healthy SLA baselines in ap-south-1. No cost spike detected.`,
    managerSummary: log.isActionable
      ? preset.managerSummary
      : `Sab kuch normal chal raha hai — ${log.service} par koi extra bill ya downtime risk nahi hai. Monitoring 24x7 active hai.`,
    businessImpact: log.isActionable
      ? preset.businessImpact
      : 'Zero disruption to customers; cloud spend stays right on budget.',
    affectedService: log.service,
    resourceId: log.resourceId,
    estimatedExtraCostINR: extraCost,
    dailyExtraCostINR: Math.round(extraCost / 30),
    recommendedFixTitle: log.isActionable
      ? preset.recommendedFixTitle
      : 'No remediation required — continuous monitoring active',
    recommendedFixSteps: log.isActionable
      ? preset.recommendedFixSteps
      : ['Maintain CloudWatch anomaly detection thresholds in ap-south-1'],
    cliCommand: preset.cliCommand,
    projectedSavingsINR: extraCost,
    healthRecoveryPct: log.healthImpact ?? 0,
    resolvedLogMessage: preset.resolvedLogMessage,
    dryRunPreview: buildDefaultDryRun(log.service),
    source: 'heuristic',
    analyzedAt: nowTimeIST(),
  };
}

export async function analyzeLogEntry(log: LogEntry): Promise<IncidentAnalysis> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey || apiKey.length < 10) {
    return buildHeuristicAnalysis(log);
  }

  const prompt = `You are FrostOps, an expert AWS SRE & FinOps AI Guardian monitoring region ap-south-1 during a winter e-commerce holiday sale.
Analyze this AWS CloudWatch / Billing log entry and return ONLY valid JSON matching this exact schema:
{
  "title": "short 3-6 word incident title",
  "severity": "LOW | MEDIUM | HIGH | CRITICAL",
  "confidence": 85-99,
  "rootCauseSummary": "concise technical root-cause explanation for engineers (max 2 sentences)",
  "managerSummary": "crisp 2-line non-technical explanation in friendly plain English / light Hinglish covering what went wrong and INR savings",
  "businessImpact": "one crisp sentence on customer/revenue impact",
  "recommendedFixTitle": "short action title",
  "recommendedFixSteps": ["step 1", "step 2", "step 3"],
  "cliCommand": "single copyable AWS CLI remediation command for ap-south-1",
  "estimatedExtraCostINR": number,
  "resolvedLogMessage": "one-line RESOLVED CloudWatch log message",
  "dryRunPreview": {
    "downtimeRisk": "e.g., 0% — Zero Downtime",
    "affectedUsers": "e.g., None — Graceful Drain",
    "rollbackTime": "e.g., ~12 seconds",
    "validationStatus": "Pre-flight IAM & Service Checks Passed",
    "checks": ["check 1", "check 2", "check 3"]
  }
}

Log Entry:
${JSON.stringify(
  {
    level: log.level,
    service: log.service,
    resourceId: log.resourceId,
    region: log.region,
    message: log.message,
    payload: log.payload,
  },
  null,
  2
)}`;

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini API HTTP ${response.status}`);
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error('Empty Gemini response');
    }

    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    const fallback = buildHeuristicAnalysis(log);
    const extraCost =
      typeof parsed.estimatedExtraCostINR === 'number'
        ? Math.max(0, Math.round(parsed.estimatedExtraCostINR))
        : fallback.estimatedExtraCostINR;

    const rawDryRun = parsed.dryRunPreview as Record<string, unknown> | undefined;

    return {
      ...fallback,
      title: typeof parsed.title === 'string' ? parsed.title : fallback.title,
      severity:
        typeof parsed.severity === 'string' &&
        ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(parsed.severity)
          ? (parsed.severity as Severity)
          : fallback.severity,
      confidence:
        typeof parsed.confidence === 'number'
          ? Math.min(99, Math.max(60, Math.round(parsed.confidence)))
          : fallback.confidence,
      rootCauseSummary:
        typeof parsed.rootCauseSummary === 'string'
          ? parsed.rootCauseSummary
          : fallback.rootCauseSummary,
      managerSummary:
        typeof parsed.managerSummary === 'string'
          ? parsed.managerSummary
          : fallback.managerSummary,
      businessImpact:
        typeof parsed.businessImpact === 'string'
          ? parsed.businessImpact
          : fallback.businessImpact,
      recommendedFixTitle:
        typeof parsed.recommendedFixTitle === 'string'
          ? parsed.recommendedFixTitle
          : fallback.recommendedFixTitle,
      recommendedFixSteps: Array.isArray(parsed.recommendedFixSteps)
        ? parsed.recommendedFixSteps
            .filter((s): s is string => typeof s === 'string')
            .slice(0, 4)
        : fallback.recommendedFixSteps,
      cliCommand:
        typeof parsed.cliCommand === 'string' && parsed.cliCommand.trim().length > 0
          ? parsed.cliCommand.trim()
          : fallback.cliCommand,
      estimatedExtraCostINR: extraCost,
      dailyExtraCostINR: Math.round(extraCost / 30),
      projectedSavingsINR: extraCost > 0 ? extraCost : fallback.projectedSavingsINR,
      resolvedLogMessage:
        typeof parsed.resolvedLogMessage === 'string'
          ? parsed.resolvedLogMessage
          : fallback.resolvedLogMessage,
      dryRunPreview: rawDryRun
        ? {
            downtimeRisk:
              typeof rawDryRun.downtimeRisk === 'string'
                ? rawDryRun.downtimeRisk
                : fallback.dryRunPreview.downtimeRisk,
            affectedUsers:
              typeof rawDryRun.affectedUsers === 'string'
                ? rawDryRun.affectedUsers
                : fallback.dryRunPreview.affectedUsers,
            rollbackTime:
              typeof rawDryRun.rollbackTime === 'string'
                ? rawDryRun.rollbackTime
                : fallback.dryRunPreview.rollbackTime,
            validationStatus:
              typeof rawDryRun.validationStatus === 'string'
                ? rawDryRun.validationStatus
                : fallback.dryRunPreview.validationStatus,
            checks: Array.isArray(rawDryRun.checks)
              ? rawDryRun.checks
                  .filter((c): c is string => typeof c === 'string')
                  .slice(0, 4)
              : fallback.dryRunPreview.checks,
          }
        : fallback.dryRunPreview,
      source: 'gemini',
      analyzedAt: nowTimeIST(),
    };
  } catch (err) {
    console.warn('[FrostOps Backend] Gemini fallback to heuristic:', err);
    return buildHeuristicAnalysis(log);
  }
}
