'use strict';

const express = require('express');
const controller = require('../controllers/category.controller');
const { authenticate, requireRole } = require('../middlewares/auth.middleware');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);
router.get('/', controller.list);
router.post('/', requireRole(ROLES.ADMIN), controller.create);
router.patch('/:code', requireRole(ROLES.ADMIN), controller.update);

module.exports = router;
