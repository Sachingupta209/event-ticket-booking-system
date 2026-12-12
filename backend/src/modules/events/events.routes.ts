import { RequestHandler, Router } from 'express';
import { requireAdmin } from '../../middleware/authMiddleware';
import { EventsController } from './events.controller';

/**
 * Defines protected event management endpoints under /api/events.
 */
export function createEventsRouter(
  eventsController: EventsController,
  authenticate: RequestHandler,
): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/', eventsController.listUpcoming);
  router.get('/search', eventsController.search);
  router.post('/', requireAdmin, eventsController.create);
  router.put('/:id', requireAdmin, eventsController.update);
  router.delete('/:id', requireAdmin, eventsController.remove);

  return router;
}
