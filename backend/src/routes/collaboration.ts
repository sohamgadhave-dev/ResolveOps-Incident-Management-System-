import { Router, type Request, type RequestHandler } from 'express';
import type { CollaborationService } from '../services/collaboration.js';
import type { AnalyticsService } from '../services/analytics.js';
import { requireRole } from '../middleware/auth.js';
import { incidentIdInput } from '../services/incidents.js';

export function collaborationRoutes(
  service: CollaborationService,
  analytics: AnalyticsService,
  auth: RequestHandler,
) {
  const router = Router();
  const actor = (req: Request) => ({ id: req.user!.id, role: req.user!.role });
  const id = (req: Request) => incidentIdInput.parse(req.params.id);
  router.get('/incidents/:id/comments', auth, async (req, res) =>
    res.json({
      success: true,
      data: await service.comments(actor(req), id(req), req.query),
    }),
  );
  router.post('/incidents/:id/comments', auth, async (req, res) =>
    res.status(201).json({
      success: true,
      data: await service.addComment(actor(req), id(req), req.body),
    }),
  );
  router.get('/incidents/:id/activity', auth, async (req, res) =>
    res.json({
      success: true,
      data: await service.activity(actor(req), id(req), req.query),
    }),
  );
  router.get('/audit-logs', auth, requireRole('ADMIN'), async (req, res) =>
    res.json({
      success: true,
      data: await service.audit(actor(req), req.query),
    }),
  );
  router.get('/analytics/:metric', auth, async (req, res) => {
    const data = await analytics.get(actor(req));
    const metrics: Record<string, unknown> = {
      overview: data,
      'incidents-by-status': data.byStatus,
      'incidents-by-priority': data.byPriority,
      'incidents-by-category': data.byCategory,
      'incident-trends': data.trends,
      sla: { compliance: data.slaCompliance, overdue: data.overdue },
    };
    const metric = req.params.metric;
    if (typeof metric !== 'string' || !Object.hasOwn(metrics, metric))
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Metric not found' },
      });
    return res.json({ success: true, data: metrics[metric] });
  });
  return router;
}
