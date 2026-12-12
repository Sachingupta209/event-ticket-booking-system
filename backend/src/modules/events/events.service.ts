import { AppError } from '../../errors/AppError';
import { EventsRepository } from './events.repository';
import { EventInput, EventRow, ValidatedEventData } from './events.types';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getSqliteErrorCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return (error as { code?: string }).code;
  }
  return undefined;
}

function requireNonEmptyString(value: unknown, fieldLabel: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new AppError(`${fieldLabel} is required`, 400);
  }
  return value.trim();
}

function requireNonNegativeInteger(value: unknown, fieldLabel: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new AppError(`${fieldLabel} must be a non-negative whole number`, 400);
  }
  return value;
}

function parseUtcIsoDate(value: unknown): string {
  const raw = requireNonEmptyString(value, 'Event date and time');
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError('Event date and time must be a valid date', 400);
  }
  return parsed.toISOString();
}

function validateEventInput(input: EventInput): ValidatedEventData {
  if (!isPlainObject(input)) {
    throw new AppError('Invalid request body', 400);
  }

  return {
    event_code: requireNonEmptyString(input.event_code, 'Event code').toUpperCase(),
    name: requireNonEmptyString(input.name, 'Event name'),
    venue: requireNonEmptyString(input.venue, 'Venue'),
    category: requireNonEmptyString(input.category, 'Category').toLowerCase(),
    date_time: parseUtcIsoDate(input.date_time),
    ticket_price: requireNonNegativeInteger(input.ticket_price, 'Ticket price'),
    seats_available: requireNonNegativeInteger(input.seats_available, 'Seats available'),
  };
}

export function parsePositiveIntId(rawId: string): number {
  if (!/^\d+$/.test(rawId)) {
    throw new AppError('Invalid event ID', 400);
  }
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new AppError('Invalid event ID', 400);
  }
  return id;
}

/**
 * Enforces event management business rules and delegates persistence.
 */
export class EventsService {
  constructor(private readonly eventsRepository: EventsRepository) {}

  listUpcomingEvents(): EventRow[] {
    const nowUtcIso = new Date().toISOString();
    return this.eventsRepository.findUpcoming(nowUtcIso);
  }

  createEvent(input: EventInput): EventRow {
    const data = validateEventInput(input);

    const existing = this.eventsRepository.findByEventCode(data.event_code);
    if (existing) {
      throw new AppError('An event with this event code already exists', 409);
    }

    try {
      return this.eventsRepository.create(data);
    } catch (error) {
      if (getSqliteErrorCode(error) === 'SQLITE_CONSTRAINT_UNIQUE') {
        throw new AppError('An event with this event code already exists', 409);
      }
      throw error;
    }
  }

  updateEvent(rawId: string, input: EventInput): EventRow {
    const id = parsePositiveIntId(rawId);
    const data = validateEventInput(input);

    const existingEvent = this.eventsRepository.findById(id);
    if (!existingEvent) {
      throw new AppError('Event not found', 404);
    }

    const eventWithCode = this.eventsRepository.findByEventCode(data.event_code);
    if (eventWithCode && eventWithCode.id !== id) {
      throw new AppError('An event with this event code already exists', 409);
    }

    try {
      const updated = this.eventsRepository.update(id, data);
      if (!updated) {
        throw new AppError('Event not found', 404);
      }
      return updated;
    } catch (error) {
      if (getSqliteErrorCode(error) === 'SQLITE_CONSTRAINT_UNIQUE') {
        throw new AppError('An event with this event code already exists', 409);
      }
      throw error;
    }
  }

  deleteEvent(rawId: string): void {
    const id = parsePositiveIntId(rawId);

    const existingEvent = this.eventsRepository.findById(id);
    if (!existingEvent) {
      throw new AppError('Event not found', 404);
    }

    if (this.eventsRepository.hasBookings(id)) {
      throw new AppError(
        'Cannot delete an event that has existing booking records',
        409,
      );
    }

    try {
      const deleted = this.eventsRepository.delete(id);
      if (!deleted) {
        throw new AppError('Event not found', 404);
      }
    } catch (error) {
      if (getSqliteErrorCode(error) === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
        throw new AppError(
          'Cannot delete an event that has existing booking records',
          409,
        );
      }
      throw error;
    }
  }
}
