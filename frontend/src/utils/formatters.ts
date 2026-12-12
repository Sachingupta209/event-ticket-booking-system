const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatPaiseToRupees(paise: number): string {
  return inrFormatter.format(paise / 100);
}

/**
 * Converts a rupee input string (up to 2 decimals) into integer paise.
 * Returns null if blank or invalid.
 */
export function rupeesToPaise(rawRupees: string): number | null {
  const trimmed = rawRupees.trim();
  if (!trimmed) {
    return null;
  }
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return Number.NaN;
  }
  return Math.round(Number(trimmed) * 100);
}

export function formatLocalDateTime(utcIso: string): {
  date: string;
  time: string;
} {
  const parsed = new Date(utcIso);
  if (Number.isNaN(parsed.getTime())) {
    return { date: utcIso, time: '' };
  }
  return {
    date: parsed.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }),
    time: parsed.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
}

/**
 * Converts a YYYY-MM-DD date string in the user's local timezone to a UTC
 * ISO-8601 start-of-day (00:00:00.000) or end-of-day (23:59:59.999) boundary.
 */
export function localDateToUtcIso(
  dateStr: string,
  boundary: 'start' | 'end',
): string | null {
  const trimmed = dateStr.trim();
  if (!trimmed) {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);

  const localDate =
    boundary === 'end'
      ? new Date(year, month, day, 23, 59, 59, 999)
      : new Date(year, month, day, 0, 0, 0, 0);

  if (
    Number.isNaN(localDate.getTime()) ||
    localDate.getFullYear() !== year ||
    localDate.getMonth() !== month ||
    localDate.getDate() !== day
  ) {
    return null;
  }

  return localDate.toISOString();
}

export function isEventInPast(utcIso: string): boolean {
  const parsed = new Date(utcIso);
  if (Number.isNaN(parsed.getTime())) {
    return true;
  }
  return parsed.getTime() <= Date.now();
}

export function paiseToRupeesInput(paise: number): string {
  return (paise / 100).toFixed(2);
}

/**
 * Converts a UTC ISO timestamp to local YYYY-MM-DDTHH:mm for <input type="datetime-local">.
 */
export function utcIsoToLocalDateTimeInput(utcIso: string): string {
  const parsed = new Date(utcIso);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = parsed.getFullYear();
  const month = pad(parsed.getMonth() + 1);
  const day = pad(parsed.getDate());
  const hours = pad(parsed.getHours());
  const minutes = pad(parsed.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

/**
 * Converts a local datetime-local input value into a UTC ISO-8601 string.
 */
export function localDateTimeInputToUtcIso(localValue: string): string | null {
  const trimmed = localValue.trim();
  if (!trimmed) {
    return null;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed.toISOString();
}
