export type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'COST_SPIKE' | 'RESOLVED';
export type AwsService = 'EC2' | 'Lambda' | 'RDS' | 'S3';
export type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface DryRunPreview {
  downtimeRisk: string;
  affectedUsers: string;
  rollbackTime: string;
  validationStatus: string;
  checks: string[];
  executedAt?: string;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  service: AwsService;
  logGroup: string;
  resourceId: string;
  region: string;
  message: string;
  payload: Record<string, string | number | boolean | string[]>;
  isActionable: boolean;
  resolved?: boolean;
  estimatedExtraCostINR?: number;
  healthImpact?: number;
  incidentTag?: string;
  isCustom?: boolean;
}

export interface IncidentAnalysis {
  logId: string;
  title: string;
  severity: Severity;
  confidence: number;
  rootCauseSummary: string;
  managerSummary: string;
  businessImpact: string;
  affectedService: AwsService;
  resourceId: string;
  estimatedExtraCostINR: number;
  dailyExtraCostINR: number;
  recommendedFixTitle: string;
  recommendedFixSteps: string[];
  cliCommand: string;
  projectedSavingsINR: number;
  healthRecoveryPct: number;
  resolvedLogMessage: string;
  dryRunPreview: DryRunPreview;
  source: 'gemini' | 'heuristic';
  analyzedAt: string;
}

export interface PostMortemRecord {
  incidentId: string;
  title: string;
  service: AwsService;
  resourceId: string;
  region: string;
  resolvedAt: string;
  rootCause: string;
  managerSummary: string;
  appliedCliCommand: string;
  dryRunResult: string;
  monthlySavedINR: number;
}

export interface StoredIncidentRecord {
  id: string;
  log: LogEntry;
  analysis?: IncidentAnalysis;
  resolvedLog?: LogEntry;
  postMortem?: PostMortemRecord;
  resolved: boolean;
  updatedAt: string;
}

export interface AnalyzeRequestBody {
  rawLog?: string;
  log?: LogEntry;
}

export interface ResolveRequestBody {
  incidentId: string;
  log?: LogEntry;
  resolvedLog?: LogEntry;
  analysis?: IncidentAnalysis;
  postMortem?: PostMortemRecord;
}
