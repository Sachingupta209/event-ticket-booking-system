import {
  BookEventResponse,
  EventMutationPayload,
  EventResponse,
  EventSearchFilters,
  EventsListResponse,
} from '../types/event';
import { localDateToUtcIso, rupeesToPaise } from '../utils/formatters';
import { apiFetch } from './client';

export function fetchUpcomingEvents(token: string): Promise<EventsListResponse> {
  return apiFetch<EventsListResponse>('/api/events', {
    method: 'GET',
    token,
  });
}

export function buildEventSearchParams(
  filters: EventSearchFilters,
): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.name.trim()) params.set('name', filters.name.trim());
  if (filters.venue.trim()) params.set('venue', filters.venue.trim());
  if (filters.category.trim()) params.set('category', filters.category.trim());

  const startUtc = localDateToUtcIso(filters.startDate, 'start');
  if (startUtc) params.set('startDate', startUtc);

  const endUtc = localDateToUtcIso(filters.endDate, 'end');
  if (endUtc) params.set('endDate', endUtc);

  const minPaise = rupeesToPaise(filters.minPrice);
  if (minPaise !== null && !Number.isNaN(minPaise)) {
    params.set('minPrice', String(minPaise));
  }

  const maxPaise = rupeesToPaise(filters.maxPrice);
  if (maxPaise !== null && !Number.isNaN(maxPaise)) {
    params.set('maxPrice', String(maxPaise));
  }

  return params;
}

export function searchUpcomingEvents(
  token: string,
  filters: EventSearchFilters,
): Promise<EventsListResponse> {
  const params = buildEventSearchParams(filters);
  const query = params.toString();
  const path = query ? `/api/events/search?${query}` : '/api/events/search';

  return apiFetch<EventsListResponse>(path, {
    method: 'GET',
    token,
  });
}

export function bookEventTickets(
  token: string,
  eventId: number,
  tickets: number,
): Promise<BookEventResponse> {
  return apiFetch<BookEventResponse>(`/api/events/${eventId}/book`, {
    method: 'POST',
    token,
    body: { tickets },
  });
}

export function createAdminEvent(
  token: string,
  payload: EventMutationPayload,
): Promise<EventResponse> {
  return apiFetch<EventResponse>('/api/events', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function updateAdminEvent(
  token: string,
  eventId: number,
  payload: EventMutationPayload,
): Promise<EventResponse> {
  return apiFetch<EventResponse>(`/api/events/${eventId}`, {
    method: 'PUT',
    token,
    body: payload,
  });
}

export function deleteAdminEvent(
  token: string,
  eventId: number,
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/api/events/${eventId}`, {
    method: 'DELETE',
    token,
  });
}

export function addAdminEventSeats(
  token: string,
  eventId: number,
  seats: number,
): Promise<EventResponse> {
  return apiFetch<EventResponse>(`/api/events/${eventId}/add-seats`, {
    method: 'POST',
    token,
    body: { seats },
  });
}
