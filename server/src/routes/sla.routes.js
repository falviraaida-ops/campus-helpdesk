'use strict';

const express = require('express');
const controller = require('../controllers/sla.controller');
const { authenticate, requireRole } = require('../middlewares/auth.middleware');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);
router.get('/', controller.list);
router.put('/:priority', requireRole(ROLES.ADMIN), controller.update);

module.exports = router;
