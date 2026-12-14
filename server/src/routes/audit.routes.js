'use strict';

const express = require('express');
const controller = require('../controllers/ticket.controller');
const { authenticate, requireRole } = require('../middlewares/auth.middleware');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);
router.get('/', requireRole(ROLES.ADMIN), controller.getGlobalAuditLogs);

module.exports = router;
