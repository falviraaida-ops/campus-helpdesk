'use strict';

const express = require('express');
const controller = require('../controllers/ticket.controller');
const { authenticate, requireRole } = require('../middlewares/auth.middleware');
const { ticketCreateUpload } = require('../middlewares/upload.middleware');
const { ROLES } = require('../config/constants');

const router = express.Router();

// Semua endpoint tiket membutuhkan token JWT yang valid.
router.use(authenticate);

router.get('/verification-queue', requireRole(ROLES.ADMIN), controller.getVerificationQueue);
router.get('/queue', requireRole(ROLES.TECHNICIAN, ROLES.ADMIN), controller.getQueue);
router.get('/', controller.listTickets);
router.post('/', ticketCreateUpload, controller.createTicket);
router.get('/:id', controller.getTicketById);
router.patch(
  '/:id/status',
  requireRole(ROLES.TECHNICIAN, ROLES.ADMIN),
  controller.updateStatus,
);
router.post('/:id/claim', requireRole(ROLES.TECHNICIAN, ROLES.ADMIN), controller.claimTicket);
router.post('/:id/resolve', requireRole(ROLES.TECHNICIAN, ROLES.ADMIN), controller.resolveTicket);
router.patch('/:id/verify', requireRole(ROLES.ADMIN), controller.verifyTicket);
router.patch('/:id/assign', requireRole(ROLES.ADMIN), controller.assignTicket);
router.patch(
  '/:id/priority',
  requireRole(ROLES.TECHNICIAN, ROLES.ADMIN),
  controller.updatePriority,
);
router.get(
  '/:id/audit-logs',
  requireRole(ROLES.TECHNICIAN, ROLES.ADMIN),
  controller.getAuditLogs,
);

module.exports = router;
