import { request } from './http';
import type { Category } from '../types/ticket';

interface DataEnvelope<T> {
  data: T;
}

export async function listCategories(activeOnly = false): Promise<Category[]> {
  const response = await request<DataEnvelope<Category[]>>(
    `/categories${activeOnly ? '?active=true' : ''}`,
  );
  return response.data;
}

export async function createCategory(payload: {
  code: string;
  name: string;
  description?: string;
  isActive?: boolean;
  isPhysical?: boolean;
  requiresPhoto?: boolean;
}): Promise<Category> {
  const response = await request<DataEnvelope<Category>>('/categories', {
    method: 'POST',
    body: payload,
  });
  return response.data;
}

export async function updateCategory(
  code: string,
  payload: {
    name: string;
    description?: string;
    isActive?: boolean;
    isPhysical?: boolean;
    requiresPhoto?: boolean;
  },
): Promise<Category> {
  const response = await request<DataEnvelope<Category>>(`/categories/${code}`, {
    method: 'PATCH',
    body: payload,
  });
  return response.data;
}
