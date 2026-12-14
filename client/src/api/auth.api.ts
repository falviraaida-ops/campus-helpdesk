import { request } from './http';
import type {
  AuthUser,
  LoginPayload,
  LoginResponse,
  PasswordChangePayload,
  ProfilePayload,
  RegisterPayload,
} from '../types/auth';

interface DataEnvelope<T> {
  data: T;
}

export async function login(payload: LoginPayload): Promise<LoginResponse> {
  const response = await request<DataEnvelope<LoginResponse>>('/auth/login', {
    method: 'POST',
    body: payload,
  });
  return response.data;
}

export async function register(payload: RegisterPayload): Promise<LoginResponse> {
  const response = await request<DataEnvelope<LoginResponse>>('/auth/register', {
    method: 'POST',
    body: payload,
  });
  return response.data;
}

export async function getMe(): Promise<AuthUser> {
  const response = await request<DataEnvelope<AuthUser>>('/auth/me');
  return response.data;
}

export async function updateProfile(payload: ProfilePayload): Promise<AuthUser> {
  const response = await request<DataEnvelope<AuthUser>>('/auth/profile', {
    method: 'PATCH',
    body: payload,
  });
  return response.data;
}

export async function changePassword(payload: PasswordChangePayload): Promise<void> {
  await request<DataEnvelope<{ message: string }>>('/auth/change-password', {
    method: 'POST',
    body: payload,
  });
}

export async function logout(): Promise<void> {
  await request<DataEnvelope<{ message: string }>>('/auth/logout', { method: 'POST' });
}
