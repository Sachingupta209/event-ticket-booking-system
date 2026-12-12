import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as clientModule from './api/client';

describe('API client base URL configuration', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('uses relative /api paths by default for local dev proxy compatibility', async () => {
    vi.stubEnv('VITE_API_BASE_URL', '');
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ status: 'ok' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const buildApiUrl = (
      clientModule as unknown as {
        buildApiUrl: (path: string, baseUrl?: string) => string;
      }
    ).buildApiUrl;
    expect(typeof buildApiUrl).toBe('function');
    expect(buildApiUrl('/api/health')).toBe('/api/health');

    await clientModule.apiFetch('/api/health');
    expect(fetchMock).toHaveBeenCalledWith('/api/health', expect.any(Object));
  });

  it('prepends normalized VITE_API_BASE_URL when configured for production', async () => {
    vi.stubEnv('VITE_API_BASE_URL', ' https://api.eventhub.example.com/ ');
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ events: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const buildApiUrl = (
      clientModule as unknown as {
        buildApiUrl: (path: string, baseUrl?: string) => string;
      }
    ).buildApiUrl;
    expect(buildApiUrl('/api/events')).toBe(
      'https://api.eventhub.example.com/api/events',
    );
    expect(buildApiUrl('api/events', 'https://api.eventhub.example.com')).toBe(
      'https://api.eventhub.example.com/api/events',
    );

    await clientModule.apiFetch('/api/events');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.eventhub.example.com/api/events',
      expect.any(Object),
    );
  });
});
