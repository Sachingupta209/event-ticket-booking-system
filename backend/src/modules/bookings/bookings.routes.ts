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

/**
 * Defines user booking history and cancellation endpoints under /api/bookings.
 */
export function createBookingsRouter(
  bookingsController: BookingsController,
  authenticate: RequestHandler,
): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/me', bookingsController.getMyBookings);
  router.post('/:id/cancel', bookingsController.cancel);

  return router;
}
