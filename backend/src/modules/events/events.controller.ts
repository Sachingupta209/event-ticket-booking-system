import { NextFunction, Request, Response } from 'express';
import { EventsService } from './events.service';

/**
 * Translates HTTP event requests into EventsService calls and JSON responses.
 */
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  listUpcoming = (_req: Request, res: Response, next: NextFunction): void => {
    try {
      const events = this.eventsService.listUpcomingEvents();
      res.status(200).json({ events });
    } catch (error) {
      next(error);
    }
  };

  search = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const events = this.eventsService.searchUpcomingEvents(req.query);
      res.status(200).json({ events });
    } catch (error) {
      next(error);
    }
  };

  create = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const event = this.eventsService.createEvent(req.body ?? {});
      res.status(201).json({ event });
    } catch (error) {
      next(error);
    }
  };

  update = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const event = this.eventsService.updateEvent(req.params.id, req.body ?? {});
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  };

  remove = (req: Request, res: Response, next: NextFunction): void => {
    try {
      this.eventsService.deleteEvent(req.params.id);
      res.status(200).json({ message: 'Event deleted successfully' });
    } catch (error) {
      next(error);
    }
  };
}
