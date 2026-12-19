import { Router, type Request, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { AiService } from '../services/ai.js';
import { incidentIdInput } from '../services/incidents.js';

export function aiRoutes(service: AiService, auth: RequestHandler) {
  const router = Router();
  const limit = rateLimit({
    windowMs: 60000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
  });
  const actor = (req: Request) => ({ id: req.user!.id, role: req.user!.role });
  const id = (req: Request) => incidentIdInput.parse(req.params.id);
  router.post('/incidents/duplicates/check', auth, limit, async (req, res) =>
    res.json({
      success: true,
      data: await service.duplicates(actor(req), req.body),
    }),
  );
  router.post('/incidents/:id/ai/analyze', auth, limit, async (req, res) =>
    res.json({
      success: true,
      data: await service.analyze(actor(req), id(req)),
    }),
  );
  router.get('/incidents/:id/ai/analysis', auth, async (req, res) =>
    res.json({
      success: true,
      data: await service.latest(actor(req), id(req)),
    }),
  );
  router.post(
    '/incidents/:id/ai/recommendations',
    auth,
    limit,
    async (req, res) =>
      res.json({
        success: true,
        data: await service.recommendations(actor(req), id(req)),
      }),
  );
  router.get('/knowledge-base', auth, async (req, res) =>
    res.json({ success: true, data: await service.knowledgeList(actor(req)) }),
  );
  router.post('/knowledge-base', auth, limit, async (req, res) =>
    res.status(201).json({
      success: true,
      data: await service.createKnowledge(actor(req), req.body),
    }),
  );
  router.get('/knowledge-base/:id', auth, async (req, res) => {
    return res.json({
      success: true,
      data: await service.knowledgeGet(
        actor(req),
        z.string().parse(req.params.id),
      ),
    });
  });
  router.post('/knowledge-base/:id/reindex', auth, limit, async (req, res) =>
    res.json({
      success: true,
      data: await service.reindex(actor(req), z.string().parse(req.params.id)),
    }),
  );
  router.patch('/knowledge-base/:id', auth, async (req, res) =>
    res.json({
      success: true,
      data: await service.knowledgeUpdate(
        actor(req),
        z.string().parse(req.params.id),
        req.body,
      ),
    }),
  );
  return router;
}
