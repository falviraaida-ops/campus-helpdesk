'use strict';

const express = require('express');
const controller = require('../controllers/rating.controller');
const { authenticate } = require('../middlewares/auth.middleware');

const router = express.Router({ mergeParams: true });

router.use(authenticate);
router.get('/', controller.get);
router.post('/', controller.create);

module.exports = router;
