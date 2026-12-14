import { request } from './http';
import type { SlaPolicy, TicketPriority } from '../types/ticket';

interface DataEnvelope<T> {
  data: T;
}

export async function listSlaPolicies(): Promise<SlaPolicy[]> {
  const response = await request<DataEnvelope<SlaPolicy[]>>('/sla-policies');
  return response.data;
}

export async function updateSlaPolicy(
  priority: TicketPriority,
  hours: number,
): Promise<SlaPolicy> {
  const response = await request<DataEnvelope<SlaPolicy>>(`/sla-policies/${priority}`, {
    method: 'PUT',
    body: { hours },
  });
  return response.data;
}
