import { request } from './http';
import type { CreateStaffPayload, StaffUser, UserRole } from '../types/auth';

interface DataEnvelope<T> {
  data: T;
}

export async function listUsers(filters: {
  role?: UserRole;
  active?: boolean;
  q?: string;
} = {}): Promise<StaffUser[]> {
  const params = new URLSearchParams();
  if (filters.role) params.set('role', filters.role);
  if (filters.active !== undefined) params.set('active', String(filters.active));
  if (filters.q) params.set('q', filters.q);
  const query = params.toString();
  const response = await request<DataEnvelope<StaffUser[]>>(`/users${query ? `?${query}` : ''}`);
  return response.data;
}

export async function listTechnicians(): Promise<StaffUser[]> {
  const response = await request<DataEnvelope<StaffUser[]>>('/users/technicians');
  return response.data;
}

export async function createStaff(payload: CreateStaffPayload): Promise<StaffUser> {
  const response = await request<DataEnvelope<StaffUser>>('/users', {
    method: 'POST',
    body: payload,
  });
  return response.data;
}

export async function updateUser(
  id: number,
  payload: {
    name: string;
    role: UserRole;
    isActive: boolean;
    programStudy?: string;
    phone?: string;
  },
): Promise<StaffUser> {
  const response = await request<DataEnvelope<StaffUser>>(`/users/${id}`, {
    method: 'PATCH',
    body: payload,
  });
  return response.data;
}
