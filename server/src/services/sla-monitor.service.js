'use strict';

const ticketRepository = require('../repositories/ticket.repository');
const notificationService = require('./notification.service');
const { computeSlaStatus } = require('./sla.service');
const { SLA_STATUS, TICKET_STATUS, VERIFICATION_STATUS } = require('../config/constants');

function scanOnce() {
  const tickets = ticketRepository.findAll({});
  for (const ticket of tickets) {
    if (
      ticket.status === TICKET_STATUS.RESOLVED
      || ticket.verification_status !== VERIFICATION_STATUS.ACCEPTED
    ) {
      continue;
    }

    const status = computeSlaStatus(ticket);
    if (status === SLA_STATUS.AT_RISK || status === SLA_STATUS.BREACHED) {
      notificationService.slaWarning(ticket, status);
    }
  }
}

function startSlaMonitor({ intervalMs = 60_000 } = {}) {
  scanOnce();
  const timer = setInterval(scanOnce, intervalMs);
  timer.unref?.();
  return timer;
}

module.exports = { scanOnce, startSlaMonitor };
