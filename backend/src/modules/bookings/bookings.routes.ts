import { RequestHandler, Router } from 'express';
import { requireAdmin } from '../../middleware/authMiddleware';
import { BookingsController } from './bookings.controller';

/**
 * Defines booking and seat replenishment endpoints nested under /api/events.
 */
export function createEventBookingsRouter(
  bookingsController: BookingsController,
  authenticate: RequestHandler,
): Router {
  const router = Router();

  router.use(authenticate);

  router.post('/:id/book', bookingsController.book);
  router.post('/:id/add-seats', requireAdmin, bookingsController.addSeats);

  return router;
}
