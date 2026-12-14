'use strict';

const slaRepository = require('../repositories/sla.repository');
const auditLogRepository = require('../repositories/audit-log.repository');
const {
  SLA_HOURS,
  AT_RISK_THRESHOLD,
  SLA_STATUS,
  TICKET_STATUS,
  PRIORITIES,
  AUDIT_ACTION,
} = require('../config/constants');
const { ValidationError } = require('../utils/errors');

const HOUR_IN_MS = 60 * 60 * 1000;

function getSlaHours(priority) {
  const normalized = String(priority ?? 'MEDIUM').toUpperCase();
  const policy = slaRepository.findByPriority(normalized);
  if (policy && Number.isInteger(policy.hours) && policy.hours > 0) {
    return policy.hours;
  }

  const fallback = SLA_HOURS[normalized] ?? SLA_HOURS.MEDIUM;
  return fallback;
}

function computeSlaDeadline(createdAt, priority) {
  const hours = getSlaHours(priority);
  return new Date(new Date(createdAt).getTime() + hours * HOUR_IN_MS).toISOString();
}

function computeSlaStatus(ticket, now = new Date()) {
  const createdAt = new Date(ticket.created_at).getTime();
  const deadline = new Date(ticket.sla_deadline).getTime();
  const totalDuration = deadline - createdAt;

  if (ticket.status === TICKET_STATUS.RESOLVED) {
    if (!ticket.resolved_at) {
      return SLA_STATUS.BREACHED;
    }
    const resolvedAt = new Date(ticket.resolved_at).getTime();
    return resolvedAt <= deadline ? SLA_STATUS.MET : SLA_STATUS.BREACHED;
  }

  const nowMs = now.getTime();
  if (nowMs > deadline) {
    return SLA_STATUS.BREACHED;
  }

  const remaining = deadline - nowMs;
  if (totalDuration > 0 && remaining / totalDuration <= AT_RISK_THRESHOLD) {
    return SLA_STATUS.AT_RISK;
  }

  return SLA_STATUS.ON_TRACK;
}

function listPolicies() {
  return slaRepository.list().map((row) => ({
    priority: row.priority,
    hours: row.hours,
    updatedAt: row.updated_at,
  }));
}

function isKnownPriority(priority) {
  return PRIORITIES.includes(String(priority ?? '').toUpperCase());
}

function updatePolicy(priority, hours, actor, context = {}) {
  const normalized = String(priority ?? '').toUpperCase();
  if (!PRIORITIES.includes(normalized)) {
    throw new ValidationError('Prioritas tidak valid.', [
      { field: 'priority', message: `harus salah satu dari: ${PRIORITIES.join(', ')}` },
    ]);
  }
  const parsedHours = Number(hours);
  if (!Number.isInteger(parsedHours) || parsedHours < 1 || parsedHours > 168) {
    throw new ValidationError('Durasi SLA tidak valid.', [
      { field: 'hours', message: 'harus bilangan bulat 1-168 jam' },
    ]);
  }

  const previous = slaRepository.findByPriority(normalized);
  const updatedAt = new Date().toISOString();
  const updated = slaRepository.upsert({ priority: normalized, hours: parsedHours, updatedAt });

  auditLogRepository.insert({
    entityType: 'SLA_POLICY',
    entityId: updated ? null : null,
    actorId: actor.id,
    actorName: actor.name,
    action: AUDIT_ACTION.SLA_UPDATE,
    oldValue: previous ? String(previous.hours) : null,
    newValue: String(parsedHours),
    details: { priority: normalized },
    requestId: context.requestId,
    createdAt: updatedAt,
  });

  return { priority: updated.priority, hours: updated.hours, updatedAt: updated.updated_at };
}

module.exports = {
  getSlaHours,
  computeSlaDeadline,
  computeSlaStatus,
  listPolicies,
  updatePolicy,
  isKnownPriority,
};
