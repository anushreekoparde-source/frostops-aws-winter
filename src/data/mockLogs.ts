import type { LogEntry } from '../types/frostops';

export const BASELINE_BURN_INR = 48200;
export const BASELINE_PROJECTED_SAVINGS_INR = 18500;
export const BASELINE_HEALTH_SCORE = 96.4;

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.max(0, Math.round(amount)));
}

export function getFormattedTimestamp(offsetSeconds = 0): string {
  const date = new Date(Date.now() + offsetSeconds * 1000);
  return date.toISOString().replace('T', ' ').slice(0, 19) + ' IST';
}

export const INITIAL_LOGS: LogEntry[] = [
  {
    id: 'log-cost-ec2-idle',
    timestamp: '2026-12-20 11:28:14 IST',
    level: 'COST_SPIKE',
    service: 'EC2',
    logGroup: '/aws/billing/cost-anomaly/ap-south-1',
    resourceId: 'asg-winter-web-tier',
    region: 'ap-south-1',
    message:
      'Orphaned pre-warmed EC2 fleet (6x m6i.2xlarge) running at 9.4% avg CPU utilization outside peak sale window.',
    payload: {
      anomalyId: 'ANOM-88412',
      instanceType: 'm6i.2xlarge',
      desiredCapacity: 8,
      activeNeeded: 2,
      avgCpuPercent: 9.4,
      hourlyWasteINR: 18.6,
      projectedMonthlyExcessINR: 11200,
      ownerTag: 'team-storefront',
    },
    isActionable: true,
    estimatedExtraCostINR: 11200,
    healthImpact: 1.4,
    incidentTag: 'Over-Provisioned EC2 Fleet',
  },
  {
    id: 'log-warn-s3-egress',
    timestamp: '2026-12-20 11:26:42 IST',
    level: 'WARN',
    service: 'S3',
    logGroup: '/aws/s3/winterfest-media-prod',
    resourceId: 's3://winterfest-lookbook-assets',
    region: 'ap-south-1',
    message:
      'High direct S3 egress detected for 4K hero banners without CloudFront cache headers (cache hit ratio dropped to 31%).',
    payload: {
      bucket: 'winterfest-lookbook-assets',
      requestsPerMin: 18420,
      egressGbLastHour: 412.6,
      cacheControlHeader: 'missing',
      projectedMonthlyExcessINR: 7300,
      topPrefix: 'banners/winter-jackets/',
    },
    isActionable: true,
    estimatedExtraCostINR: 7300,
    healthImpact: 2.2,
    incidentTag: 'Unoptimized S3 Media Egress',
  },
  {
    id: 'log-info-ec2-healthy',
    timestamp: '2026-12-20 11:24:09 IST',
    level: 'INFO',
    service: 'EC2',
    logGroup: '/aws/ec2/alb-healthcheck/ap-south-1',
    resourceId: 'tg-checkout-primary',
    region: 'ap-south-1',
    message:
      'ALB target group healthy across ap-south-1a and ap-south-1b. Median TLS handshake 18ms, p99 latency 142ms.',
    payload: {
      healthyHosts: 4,
      unhealthyHosts: 0,
      targetResponseTimeMs: 142,
      http5xxCount: 0,
      azDistribution: ['ap-south-1a', 'ap-south-1b'],
    },
    isActionable: false,
  },
  {
    id: 'log-info-lambda-warm',
    timestamp: '2026-12-20 11:22:31 IST',
    level: 'INFO',
    service: 'Lambda',
    logGroup: '/aws/lambda/frostops-coupon-engine',
    resourceId: 'frostops-coupon-engine:prod',
    region: 'ap-south-1',
    message:
      'Coupon validation batch executed successfully. Invocations: 2,410/min, Avg duration: 48ms, Error rate: 0.02%.',
    payload: {
      runtime: 'nodejs20.x',
      memoryMb: 512,
      avgDurationMs: 48,
      coldStarts: 3,
      throttles: 0,
    },
    isActionable: false,
  },
  {
    id: 'log-info-rds-backup',
    timestamp: '2026-12-20 11:19:55 IST',
    level: 'INFO',
    service: 'RDS',
    logGroup: '/aws/rds/instance/orders-pg-prod/postgresql',
    resourceId: 'db-orders-pg-prod',
    region: 'ap-south-1',
    message:
      'Automated snapshot rds:orders-pg-prod-2026-12-20 completed. Active connections steady at 42/250 (CPU 24%).',
    payload: {
      engine: 'postgres-16.4',
      dbInstanceClass: 'db.r6g.large',
      activeConnections: 42,
      maxConnections: 250,
      freeStorageGb: 184,
      replicationLagMs: 12,
    },
    isActionable: false,
  },
  {
    id: 'log-info-s3-lifecycle',
    timestamp: '2026-12-20 11:15:18 IST',
    level: 'INFO',
    service: 'S3',
    logGroup: '/aws/s3/frostops-audit-logs',
    resourceId: 's3://frostops-audit-ap-south-1',
    region: 'ap-south-1',
    message:
      'Lifecycle policy transitioned 128 GB of November CloudTrail archives from Standard to S3 Glacier Instant Retrieval.',
    payload: {
      transitionedObjects: 18432,
      volumeGb: 128.4,
      storageClassTarget: 'GLACIER_IR',
      estimatedMonthlySavingINR: 2450,
    },
    isActionable: false,
  },
];

export const SPIKE_LOGS: LogEntry[] = [
  {
    id: 'log-spike-ec2-runaway',
    timestamp: '2026-12-20 11:32:04 IST',
    level: 'COST_SPIKE',
    service: 'EC2',
    logGroup: '/aws/billing/cost-anomaly/ap-south-1',
    resourceId: 'asg-winter-flash-sale',
    region: 'ap-south-1',
    message:
      'CRITICAL: Winter Flash Sale surge triggered aggressive step-scaling — 14x c6i.4xlarge On-Demand nodes launched instead of Spot mix (+₹32,400/mo run-rate).',
    payload: {
      anomalyId: 'ANOM-90144',
      trigger: 'WinterFest-12PM-BannerDrop',
      instanceType: 'c6i.4xlarge',
      launchedOnDemand: 14,
      spotAllocationPercent: 0,
      estimatedBurnDeltaINR: 32400,
      region: 'ap-south-1',
    },
    isActionable: true,
    estimatedExtraCostINR: 32400,
    healthImpact: 6.5,
    incidentTag: 'Runaway On-Demand EC2 Burst',
  },
  {
    id: 'log-spike-lambda-retry',
    timestamp: '2026-12-20 11:31:58 IST',
    level: 'ERROR',
    service: 'Lambda',
    logGroup: '/aws/lambda/checkout-tax-invoice',
    resourceId: 'checkout-tax-invoice:prod',
    region: 'ap-south-1',
    message:
      'ERROR: Recursive retry storm on checkout-tax-invoice (concurrency 980/1000). Provisioned concurrency burning ₹19,600/mo extra with 24% throttle rate.',
    payload: {
      errorCode: 'TooManyRequestsException',
      memoryMb: 3008,
      concurrentExecutions: 980,
      throttledRequestsLast5m: 4120,
      retryAttemptAvg: 4.8,
      estimatedBurnDeltaINR: 19600,
    },
    isActionable: true,
    estimatedExtraCostINR: 19600,
    healthImpact: 14.2,
    incidentTag: 'Lambda Retry Storm & Over-Memory',
  },
  {
    id: 'log-spike-rds-locks',
    timestamp: '2026-12-20 11:31:51 IST',
    level: 'ERROR',
    service: 'RDS',
    logGroup: '/aws/rds/instance/orders-pg-prod/postgresql',
    resourceId: 'db-orders-pg-prod',
    region: 'ap-south-1',
    message:
      'FATAL: Remaining connection slots exhausted (248/250). Unindexed winter-wishlist query driving 96% DB CPU; auto-scaled storage IOPS costing ₹11,800/mo extra.',
    payload: {
      sqlState: '53300',
      cpuUtilizationPercent: 96.2,
      activeConnections: 248,
      maxConnections: 250,
      provisionedIops: 16000,
      slowQueryTable: 'winter_wishlist_items',
      estimatedBurnDeltaINR: 11800,
    },
    isActionable: true,
    estimatedExtraCostINR: 11800,
    healthImpact: 10.8,
    incidentTag: 'RDS Connection Exhaustion & IOPS Spike',
  },
];
