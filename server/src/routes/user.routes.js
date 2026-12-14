'use strict';

const express = require('express');
const controller = require('../controllers/user.controller');
const { authenticate, requireRole } = require('../middlewares/auth.middleware');
const { ROLES } = require('../config/constants');
const asyncHandler = require('../utils/async-handler');

const router = express.Router();

router.use(authenticate);
router.get('/technicians', requireRole(ROLES.ADMIN, ROLES.TECHNICIAN), controller.technicians);
router.get('/', requireRole(ROLES.ADMIN), controller.list);
router.post('/', requireRole(ROLES.ADMIN), asyncHandler(controller.create));
router.get('/:id', requireRole(ROLES.ADMIN), controller.get);
router.patch('/:id', requireRole(ROLES.ADMIN), controller.update);

module.exports = router;
