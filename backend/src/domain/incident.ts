import type { Role } from '../models/user.js';
import { AppError } from '../utils/errors.js';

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
export type Category = (typeof categories)[number];
export type Priority = (typeof priorities)[number];
export type Status = (typeof statuses)[number];
export interface Actor {
  id: string;
  role: Role;
}
export const slaHours: Record<Priority, number> = {
  P1: 2,
  P2: 8,
  P3: 24,
  P4: 72,
};
export function deadlineFor(created: Date, priority: Priority) {
  return new Date(created.getTime() + slaHours[priority] * 3600000);
}
export function canAccess(
  actor: Actor,
  incident: { reporterId: string; assignedEngineerId: string | null },
) {
  return (
    actor.role === 'ADMIN' ||
    (actor.role === 'REPORTER' && actor.id === incident.reporterId) ||
    (actor.role === 'ENGINEER' && actor.id === incident.assignedEngineerId)
  );
}
export function assertAccess(
  actor: Actor,
  incident: { reporterId: string; assignedEngineerId: string | null },
) {
  if (!canAccess(actor, incident))
    throw new AppError(404, 'NOT_FOUND', 'Incident not found');
}
export function slaState(
  incident: {
    createdAt: Date;
    slaDeadline: Date;
    status: Status;
    slaBreachedAt: Date | null;
  },
  now: Date,
) {
  if (incident.slaBreachedAt) return 'BREACHED';
  if (['RESOLVED', 'CLOSED'].includes(incident.status)) return 'MET';
  const remaining = incident.slaDeadline.getTime() - now.getTime();
  if (remaining <= 0) return 'OVERDUE';
  const window = Math.min(
    3600000,
    (incident.slaDeadline.getTime() - incident.createdAt.getTime()) * 0.2,
  );
  return remaining <= window ? 'DUE_SOON' : 'ON_TRACK';
}
export function assertTransition(from: Status, to: Status) {
  const allowed: Record<Status, Status[]> = {
    OPEN: ['ASSIGNED'],
    ASSIGNED: ['IN_PROGRESS'],
    IN_PROGRESS: ['RESOLVED'],
    RESOLVED: ['CLOSED', 'REOPENED'],
    CLOSED: [],
    REOPENED: ['ASSIGNED', 'IN_PROGRESS'],
  };
  if (!allowed[from].includes(to))
    throw new AppError(
      409,
      'INVALID_TRANSITION',
      'Invalid incident transition',
    );
}
