'use strict';

const ticketService = require('../services/ticket.service');
const {
  validateCreateTicket,
  validateUpdateStatus,
  validateVerifyTicket,
  validateAssignTicket,
  validatePriorityUpdate,
  validateListQuery,
} = require('../validators/ticket.validator');
const { collectFiles, removeUploadedFiles } = require('../middlewares/upload.middleware');
const { ValidationError } = require('../utils/errors');
const { TICKET_STATUS } = require('../config/constants');

function parseTicketId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError('ID tiket tidak valid.', [
      { field: 'id', message: 'harus berupa bilangan bulat positif' },
    ]);
  }
  return id;
}

function createTicket(req, res) {
  const files = collectFiles(req);
  try {
    const payload = validateCreateTicket(req.body || {});
    const ticket = ticketService.createTicket(
      payload,
      req.user,
      files,
      { requestId: req.id },
    );
    res.status(201).json({ data: ticket });
  } catch (error) {
    removeUploadedFiles(files);
    throw error;
  }
}

function listTickets(req, res) {
  const filters = validateListQuery(req.query || {});
  const tickets = ticketService.listTickets(filters, req.user);
  res.json({ data: tickets, meta: { count: tickets.length } });
}

function getQueue(req, res) {
  const tickets = ticketService.getQueue(req.user);
  res.json({ data: tickets, meta: { count: tickets.length } });
}

function getVerificationQueue(req, res) {
  const tickets = ticketService.getVerificationQueue(req.user);
  res.json({ data: tickets, meta: { count: tickets.length } });
}

function getTicketById(req, res) {
  const ticket = ticketService.getTicketById(parseTicketId(req.params.id), req.user);
  res.json({ data: ticket });
}

function updateStatus(req, res) {
  const ticketId = parseTicketId(req.params.id);
  const payload = validateUpdateStatus(req.body || {});
  const ticket = ticketService.updateTicketStatus(ticketId, payload, req.user, {
    requestId: req.id,
  });
  res.json({ data: ticket });
}

function claimTicket(req, res) {
  const ticketId = parseTicketId(req.params.id);
  const body = req.body || {};
  const payload = validateUpdateStatus({
    version: body.version,
    status: TICKET_STATUS.IN_PROGRESS,
  });
  const ticket = ticketService.updateTicketStatus(ticketId, payload, req.user, {
    requestId: req.id,
  });
  res.json({ data: ticket });
}

function resolveTicket(req, res) {
  const ticketId = parseTicketId(req.params.id);
  const body = req.body || {};
  const payload = validateUpdateStatus({
    version: body.version,
    status: TICKET_STATUS.RESOLVED,
  });
  const ticket = ticketService.updateTicketStatus(ticketId, payload, req.user, {
    requestId: req.id,
  });
  res.json({ data: ticket });
}

function verifyTicket(req, res) {
  const ticketId = parseTicketId(req.params.id);
  const payload = validateVerifyTicket(req.body || {});
  const ticket = ticketService.verifyTicket(ticketId, payload, req.user, {
    requestId: req.id,
  });
  res.json({ data: ticket });
}

function assignTicket(req, res) {
  const ticketId = parseTicketId(req.params.id);
  const payload = validateAssignTicket(req.body || {});
  const ticket = ticketService.assignTicket(ticketId, payload, req.user, {
    requestId: req.id,
  });
  res.json({ data: ticket });
}

function updatePriority(req, res) {
  const ticketId = parseTicketId(req.params.id);
  const payload = validatePriorityUpdate(req.body || {});
  const ticket = ticketService.changePriority(ticketId, payload, req.user, {
    requestId: req.id,
  });
  res.json({ data: ticket });
}

function getAuditLogs(req, res) {
  const ticketId = parseTicketId(req.params.id);
  const logs = ticketService.getAuditLogs(ticketId, req.user);
  res.json({ data: logs, meta: { count: logs.length } });
}

function getGlobalAuditLogs(req, res) {
  const logs = ticketService.getGlobalAuditLogs(req.user, req.query || {});
  res.json({ data: logs, meta: { count: logs.length } });
}

module.exports = {
  createTicket,
  listTickets,
  getQueue,
  getVerificationQueue,
  getTicketById,
  updateStatus,
  claimTicket,
  resolveTicket,
  verifyTicket,
  assignTicket,
  updatePriority,
  getAuditLogs,
  getGlobalAuditLogs,
};
