'use strict';

const express = require('express');
const controller = require('../controllers/auth.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const asyncHandler = require('../utils/async-handler');

const router = express.Router();

router.post('/register', asyncHandler(controller.register));
router.post('/login', asyncHandler(controller.login));
router.get('/me', authenticate, controller.me);
router.patch('/profile', authenticate, controller.updateProfile);
router.post('/change-password', authenticate, asyncHandler(controller.changePassword));
router.post('/logout', authenticate, controller.logout);

module.exports = router;
