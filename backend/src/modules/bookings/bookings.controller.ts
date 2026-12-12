import { NextFunction, Response } from 'express';
import { AppError } from '../../errors/AppError';
import { AuthenticatedRequest } from '../../middleware/authMiddleware';
import { BookingsService } from './bookings.service';

/**
 * Translates HTTP booking and seat-management requests into BookingsService calls.
 */
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  book = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): void => {
    try {
      if (!req.user) {
        throw new AppError('Authentication required', 401);
      }

      const booking = this.bookingsService.bookTickets(
        req.user.userId,
        req.params.id,
        req.body ?? {},
      );
      res.status(201).json({ booking });
    } catch (error) {
      next(error);
    }
  };

  addSeats = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): void => {
    try {
      const event = this.bookingsService.addSeats(req.params.id, req.body ?? {});
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  };
}
