import { IncidentModel } from '../models/incident.js';
import { IncidentRepository } from '../repositories/incidents.js';
import { AppError } from '../utils/errors.js';

export class SlaMonitor {
  constructor(
    private repo: IncidentRepository,
    private clock: () => Date = () => new Date(),
  ) {}
  async check() {
    const now = this.clock();
    const candidates = await IncidentModel.find({
      status: { $in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'REOPENED'] },
      slaDeadline: { $lte: now },
      slaBreachedAt: null,
    })
      .select('incidentId')
      .limit(200)
      .lean();
    let marked = 0;
    for (const candidate of candidates) {
      try {
        const changed = await this.repo.transaction(async (session) => {
          const incident = await this.repo.find(candidate.incidentId, session);
          if (
            !incident ||
            incident.slaBreachedAt ||
            ['RESOLVED', 'CLOSED'].includes(incident.status) ||
            incident.slaDeadline > now
          )
            return false;
          await this.repo.update(
            incident.incidentId,
            incident.version,
            {
              slaBreachedAt: incident.slaDeadline,
              isEscalated: true,
              escalatedAt: now,
            },
            session,
          );
          await this.repo.audit(
            {
              entityType: 'INCIDENT',
              entityId: incident.incidentId,
              actorId: 'SYSTEM',
              action: 'SLA_BREACHED',
              eventKey: 'sla:' + incident.incidentId,
            },
            session,
          );
          return true;
        });
        if (changed) marked++;
      } catch (error) {
        if (!(error instanceof AppError && error.status === 409)) throw error;
      }
    }
    return marked;
  }
  start() {
    let running = false;
    const tick = async () => {
      if (running) return;
      running = true;
      try {
        await this.check();
      } catch {
        console.error('SLA monitoring failed; retrying on next interval.');
      } finally {
        running = false;
      }
    };
    void tick();
    const timer = setInterval(() => void tick(), 60000);
    timer.unref();
    return () => clearInterval(timer);
  }
}
