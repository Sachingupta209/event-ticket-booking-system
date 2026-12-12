import { AppError } from '../../errors/AppError';
import { getSqliteErrorCode } from '../../utils/sqliteErrors';
import { isPlainObject, parsePositiveIntId } from '../../utils/validation';
import { EventsRepository } from './events.repository';
import {
  EventInput,
  EventRow,
  EventSearchCriteria,
  EventSearchQuery,
  ValidatedEventData,
  ValidatedEventUpdateData,
} from './events.types';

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

function validateEventMetadata(input: EventInput) {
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
  };
}

function validateCreateEventInput(input: EventInput): ValidatedEventData {
  const metadata = validateEventMetadata(input);
  return {
    ...metadata,
    seats_available: requireNonNegativeInteger(
      input.seats_available,
      'Seats available',
    ),
  };
}

function validateUpdateEventInput(input: EventInput): ValidatedEventUpdateData {
  const metadata = validateEventMetadata(input);
  const seats_available =
    input.seats_available !== undefined
      ? requireNonNegativeInteger(input.seats_available, 'Seats available')
      : undefined;
  const expected_seats_available =
    input.expected_seats_available !== undefined
      ? requireNonNegativeInteger(
          input.expected_seats_available,
          'Expected seats available',
        )
      : undefined;

  return {
    ...metadata,
    seats_available,
    expected_seats_available,
  };
}

function parseOptionalString(value: unknown, fieldLabel: string): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new AppError(`${fieldLabel} must be a string`, 400);
  }
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses an optional search date in UTC.
 * Date-only values (YYYY-MM-DD) expand to start-of-day (00:00:00.000Z) or
 * end-of-day (23:59:59.999Z) in UTC so inclusive date-range filters include
 * events occurring anywhere within the selected UTC date.
 */
function parseOptionalUtcDate(
  value: unknown,
  fieldLabel: string,
  boundary: 'start' | 'end',
): string | undefined {
  const raw = parseOptionalString(value, fieldLabel);
  if (raw === undefined) {
    return undefined;
  }

  if (DATE_ONLY_REGEX.test(raw)) {
    const isoCandidate =
      boundary === 'end' ? `${raw}T23:59:59.999Z` : `${raw}T00:00:00.000Z`;
    const parsed = new Date(isoCandidate);
    if (
      Number.isNaN(parsed.getTime()) ||
      !parsed.toISOString().startsWith(raw)
    ) {
      throw new AppError(`${fieldLabel} must be a valid date`, 400);
    }
    return parsed.toISOString();
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError(`${fieldLabel} must be a valid date`, 400);
  }
  return parsed.toISOString();
}

function parseOptionalNonNegativeInt(
  value: unknown,
  fieldLabel: string,
): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value === 'number') {
    if (!Number.isInteger(value) || value < 0) {
      throw new AppError(`${fieldLabel} must be a non-negative whole number`, 400);
    }
    return value;
  }
  if (typeof value !== 'string') {
    throw new AppError(`${fieldLabel} must be a non-negative whole number`, 400);
  }
  const trimmed = value.trim();
  if (trimmed === '') {
    return undefined;
  }
  if (!/^\d+$/.test(trimmed)) {
    throw new AppError(`${fieldLabel} must be a non-negative whole number`, 400);
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new AppError(`${fieldLabel} must be a non-negative whole number`, 400);
  }
  return parsed;
}

function validateSearchCriteria(query: EventSearchQuery): EventSearchCriteria {
  const startDate = parseOptionalUtcDate(query.startDate, 'startDate', 'start');
  const endDate = parseOptionalUtcDate(query.endDate, 'endDate', 'end');
  if (startDate && endDate && startDate > endDate) {
    throw new AppError('startDate must be before or equal to endDate', 400);
  }

  const minPrice = parseOptionalNonNegativeInt(query.minPrice, 'minPrice');
  const maxPrice = parseOptionalNonNegativeInt(query.maxPrice, 'maxPrice');
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    throw new AppError('minPrice must be less than or equal to maxPrice', 400);
  }

  return {
    name: parseOptionalString(query.name, 'name'),
    venue: parseOptionalString(query.venue, 'venue'),
    category: parseOptionalString(query.category, 'category'),
    startDate,
    endDate,
    minPrice,
    maxPrice,
  };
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

  searchUpcomingEvents(query: EventSearchQuery): EventRow[] {
    const criteria = validateSearchCriteria(query);
    const nowUtcIso = new Date().toISOString();
    return this.eventsRepository.searchUpcoming(nowUtcIso, criteria);
  }

  createEvent(input: EventInput): EventRow {
    const data = validateCreateEventInput(input);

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
    const id = parsePositiveIntId(rawId, 'event ID');
    const data = validateUpdateEventInput(input);

    try {
      const outcome = this.eventsRepository.updateAtomic(id, data);
      if (outcome.status === 'NOT_FOUND') {
        throw new AppError('Event not found', 404);
      }
      if (outcome.status === 'DUPLICATE_CODE') {
        throw new AppError('An event with this event code already exists', 409);
      }
      if (outcome.status === 'SEAT_CONFLICT') {
        throw new AppError(
          `Available seats changed while you were editing this event (latest: ${outcome.currentSeats}). Please refresh the event details and try again.`,
          409,
        );
      }
      return outcome.event;
    } catch (error) {
      if (getSqliteErrorCode(error) === 'SQLITE_CONSTRAINT_UNIQUE') {
        throw new AppError('An event with this event code already exists', 409);
      }
      throw error;
    }
  }

  deleteEvent(rawId: string): void {
    const id = parsePositiveIntId(rawId, 'event ID');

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
