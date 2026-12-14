'use strict';

const express = require('express');
const controller = require('../controllers/comment.controller');
const { authenticate } = require('../middlewares/auth.middleware');

const router = express.Router({ mergeParams: true });

router.use(authenticate);
router.get('/', controller.list);
router.post('/', controller.create);

module.exports = router;
