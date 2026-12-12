import { LoginResponse, RegisterResponse } from '../types/auth';
import { apiFetch } from './client';

export function loginUser(email: string, password: string): Promise<LoginResponse> {
  return apiFetch<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: { email, password },
    skipAuthRedirect: true,
  });
}

export function registerUser(
  name: string,
  email: string,
  password: string,
): Promise<RegisterResponse> {
  return apiFetch<RegisterResponse>('/api/auth/register', {
    method: 'POST',
    body: { name, email, password },
    skipAuthRedirect: true,
  });
}
