import { Router, type Request } from 'express';
import type { RequestHandler } from 'express';
import type { IncidentService } from '../services/incidents.js';
import type { AiService } from '../services/ai.js';
import {
  incidentIdInput,
  priorityInput,
  statusInput,
} from '../services/incidents.js';

export function incidentRoutes(
  service: IncidentService,
  auth: RequestHandler,
  ai?: AiService,
) {
  const router = Router();
  const actor = (req: Request) => ({ id: req.user!.id, role: req.user!.role });
  const id = (req: Request) => incidentIdInput.parse(req.params.id);
  router.use('/incidents', auth);
  router.post('/incidents', async (req, res) => {
    const data = await service.create(actor(req), req.body);
    if (ai)
      void ai
        .indexIncident(data.incidentId)
        .catch(() => console.warn('Incident vector indexing unavailable.'));
    return res.status(201).json({
      success: true,
      data,
    });
  });
  router.get('/incidents', async (req, res) =>
    res.json({
      success: true,
      data: await service.list(actor(req), req.query),
    }),
  );
  router.get('/incidents/:id', async (req, res) =>
    res.json({
      success: true,
      data: service.present(await service.get(actor(req), id(req))),
    }),
  );
  router.patch('/incidents/:id', async (req, res) =>
    res.json({
      success: true,
      data: await service.edit(actor(req), id(req), req.body),
    }),
  );
  router.patch('/incidents/:id/assign', async (req, res) =>
    res.json({
      success: true,
      data: await service.assign(actor(req), id(req), req.body),
    }),
  );
  router.patch('/incidents/:id/priority', async (req, res) =>
    res.json({
      success: true,
      data: await service.priority(
        actor(req),
        id(req),
        priorityInput.parse(req.body).priority,
      ),
    }),
  );
  router.patch('/incidents/:id/status', async (req, res) => {
    statusInput.parse(req.body);
    return res.json({
      success: true,
      data: await service.start(actor(req), id(req)),
    });
  });
  router.post('/incidents/:id/resolve', async (req, res) => {
    const data = await service.resolve(actor(req), id(req), req.body);
    if (ai)
      void ai
        .ingest(data.incidentId)
        .catch(() =>
          console.warn(
            'Knowledge indexing unavailable. Retry from administration.',
          ),
        );
    return res.json({
      success: true,
      data,
    });
  });
  router.post('/incidents/:id/reopen', async (req, res) =>
    res.json({
      success: true,
      data: await service.reopen(actor(req), id(req)),
    }),
  );
  router.post('/incidents/:id/close', async (req, res) =>
    res.json({ success: true, data: await service.close(actor(req), id(req)) }),
  );
  return router;
}
