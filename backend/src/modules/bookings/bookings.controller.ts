import { NextFunction, Response } from 'express';
import { AppError } from '../../errors/AppError';
import { AuthenticatedRequest } from '../../middleware/authMiddleware';
import { BookingsService } from './bookings.service';

function getAuthenticatedUserId(req: AuthenticatedRequest): number {
  if (!req.user) {
    throw new AppError('Authentication required', 401);
  }
  return req.user.userId;
}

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
      const userId = getAuthenticatedUserId(req);
      const booking = this.bookingsService.bookTickets(
        userId,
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

  getMyBookings = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): void => {
    try {
      const userId = getAuthenticatedUserId(req);
      const bookings = this.bookingsService.getMyBookings(userId);
      res.status(200).json({ bookings });
    } catch (error) {
      next(error);
    }
  };

  cancel = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): void => {
    try {
      const userId = getAuthenticatedUserId(req);
      const booking = this.bookingsService.cancelBooking(userId, req.params.id);
      res.status(200).json({ booking });
    } catch (error) {
      next(error);
    }
  };
}
