export type Role = 'REPORTER' | 'ENGINEER' | 'ADMIN';
export type Priority = 'P1' | 'P2' | 'P3' | 'P4';
export type Status =
  'OPEN' | 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED' | 'REOPENED';
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
}
export interface Incident {
  incidentId: string;
  title: string;
  description: string;
  affectedService: string;
  category: string;
  priority: Priority;
  status: Status;
  reporterId: string;
  assignedEngineerId: string | null;
  slaDeadline: string;
  slaState: string;
  slaBreachedAt: string | null;
  createdAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  rootCause: string | null;
  resolutionSummary: string | null;
  resolutionHistory: {
    rootCause: string;
    summary: string;
    resolvedAt: string;
  }[];
  aiAnalysisStatus: string;
}
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}
export interface Comment {
  _id: string;
  authorId: string;
  content: string;
  createdAt: string;
}
export interface Audit {
  _id: string;
  actorId: string;
  entityId: string;
  action: string;
  createdAt: string;
}
export interface Analysis {
  summary: string;
  suggestedCategory: string;
  suggestedPriority: Priority;
  reasoning: string;
  possibleCauses: string[];
  recommendedSteps: string[];
  suggestedTeam: string;
  possibleResolution: string;
}
export interface AiResult {
  analysis: Analysis | null;
  recommendation: {
    recommendation: string;
    sourceIds: string[];
    grounded: boolean;
  } | null;
}
export interface Knowledge {
  id: string;
  title: string;
  category: string;
  rootCause: string;
  verifiedResolution: string;
  approvalStatus: string;
  indexingStatus: string;
  sourceIncidentId?: string;
}
export interface Analytics {
  total: number;
  overdue: number;
  resolved: number;
  slaCompliance: number | null;
  meanAcknowledgeMs: number | null;
  meanResolveMs: number | null;
  byStatus: Group[];
  byPriority: Group[];
  byCategory: Group[];
  trends: Group[];
}
export interface Group {
  _id: string;
  count: number;
}
export const categories = [
  'API_FAILURE',
  'DATABASE_ISSUE',
  'AUTHENTICATION_ISSUE',
  'NETWORK_ISSUE',
  'SERVER_DOWNTIME',
  'DEPLOYMENT_FAILURE',
  'PERFORMANCE_ISSUE',
  'APPLICATION_BUG',
  'SECURITY_INCIDENT',
  'OTHER',
] as const;
export const priorities = ['P1', 'P2', 'P3', 'P4'] as const;
export const statuses = [
  'OPEN',
  'ASSIGNED',
  'IN_PROGRESS',
  'RESOLVED',
  'CLOSED',
  'REOPENED',
] as const;
export function label(value: string) {
  return value
    .toLowerCase()
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
export function date(value: string | null | undefined) {
  return value
    ? new Date(value).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : '—';
}
export function remaining(value: string) {
  const ms = new Date(value).getTime() - Date.now();
  const minutes = Math.ceil(Math.abs(ms) / 60000);
  return (
    (ms < 0 ? 'Over by ' : '') +
    Math.floor(minutes / 60) +
    'h ' +
    (minutes % 60) +
    'm'
  );
}
