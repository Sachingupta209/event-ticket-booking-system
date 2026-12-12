import { FormEvent, useState } from 'react';
import { EventSearchFilters } from '../types/event';
import { rupeesToPaise } from '../utils/formatters';

export const EMPTY_EVENT_FILTERS: EventSearchFilters = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

const CATEGORIES = [
  { value: '', label: 'All categories' },
  { value: 'concert', label: 'Concert' },
  { value: 'conference', label: 'Conference' },
  { value: 'sports', label: 'Sports' },
  { value: 'theatre', label: 'Theatre' },
];

interface EventFiltersProps {
  onSearch: (filters: EventSearchFilters) => void;
  onClear: () => void;
  isLoading: boolean;
}

export function EventFilters({
  onSearch,
  onClear,
  isLoading,
}: EventFiltersProps) {
  const [filters, setFilters] = useState<EventSearchFilters>(EMPTY_EVENT_FILTERS);
  const [validationError, setValidationError] = useState<string | null>(null);

  function updateField<K extends keyof EventSearchFilters>(
    field: K,
    value: EventSearchFilters[K],
  ) {
    setFilters((prev) => ({ ...prev, [field]: value }));
    if (validationError) {
      setValidationError(null);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      filters.startDate &&
      filters.endDate &&
      filters.startDate > filters.endDate
    ) {
      setValidationError('From date must be on or before To date.');
      return;
    }

    const minPaise = rupeesToPaise(filters.minPrice);
    const maxPaise = rupeesToPaise(filters.maxPrice);
    if (Number.isNaN(minPaise) || Number.isNaN(maxPaise)) {
      setValidationError('Price filters must be valid non-negative amounts.');
      return;
    }
    if (minPaise !== null && maxPaise !== null && minPaise > maxPaise) {
      setValidationError('Min price must be less than or equal to Max price.');
      return;
    }

    setValidationError(null);
    onSearch(filters);
  }

  function handleClear() {
    setFilters(EMPTY_EVENT_FILTERS);
    setValidationError(null);
    onClear();
  }

  return (
    <section
      aria-label="Search and filter events"
      className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-sm"
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="sm:col-span-2">
            <label
              htmlFor="filter-name"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Search by name
            </label>
            <input
              id="filter-name"
              name="name"
              type="search"
              value={filters.name}
              onChange={(e) => updateField('name', e.target.value)}
              spellCheck={false}
              enterKeyHint="search"
              placeholder="e.g. Indie Rock Night"
              className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 min-h-11"
            />
          </div>

          <div>
            <label
              htmlFor="filter-venue"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Venue
            </label>
            <input
              id="filter-venue"
              name="venue"
              type="text"
              value={filters.venue}
              onChange={(e) => updateField('venue', e.target.value)}
              spellCheck={false}
              placeholder="e.g. City Arena"
              className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 min-h-11"
            />
          </div>

          <div>
            <label
              htmlFor="filter-category"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Category
            </label>
            <select
              id="filter-category"
              name="category"
              value={filters.category}
              onChange={(e) => updateField('category', e.target.value)}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 min-h-11"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat.value || 'all'} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div>
            <label
              htmlFor="filter-start-date"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              From date
            </label>
            <input
              id="filter-start-date"
              name="startDate"
              type="date"
              value={filters.startDate}
              onChange={(e) => updateField('startDate', e.target.value)}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 min-h-11"
            />
          </div>

          <div>
            <label
              htmlFor="filter-end-date"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              To date
            </label>
            <input
              id="filter-end-date"
              name="endDate"
              type="date"
              value={filters.endDate}
              onChange={(e) => updateField('endDate', e.target.value)}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 min-h-11"
            />
          </div>

          <div>
            <label
              htmlFor="filter-min-price"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Min price (₹)
            </label>
            <input
              id="filter-min-price"
              name="minPrice"
              type="text"
              inputMode="decimal"
              value={filters.minPrice}
              onChange={(e) => updateField('minPrice', e.target.value)}
              placeholder="0"
              className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 min-h-11"
            />
          </div>

          <div>
            <label
              htmlFor="filter-max-price"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Max price (₹)
            </label>
            <input
              id="filter-max-price"
              name="maxPrice"
              type="text"
              inputMode="decimal"
              value={filters.maxPrice}
              onChange={(e) => updateField('maxPrice', e.target.value)}
              placeholder="5000"
              className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 min-h-11"
            />
          </div>
        </div>

        {validationError ? (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
          >
            {validationError}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={handleClear}
            disabled={isLoading}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-indigo-600 disabled:opacity-60 min-h-11"
          >
            Clear filters
          </button>
          <button
            type="submit"
            disabled={isLoading}
            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60 min-h-11"
          >
            Apply filters
          </button>
        </div>
      </form>
    </section>
  );
}
