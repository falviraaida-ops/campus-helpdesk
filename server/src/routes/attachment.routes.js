'use strict';

const express = require('express');
const controller = require('../controllers/attachment.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { attachmentUpload } = require('../middlewares/upload.middleware');

const ticketAttachmentRouter = express.Router({ mergeParams: true });
ticketAttachmentRouter.use(authenticate);
ticketAttachmentRouter.get('/', controller.list);
ticketAttachmentRouter.post('/', attachmentUpload, controller.create);

const attachmentRouter = express.Router();
attachmentRouter.use(authenticate);
attachmentRouter.get('/:id/download', controller.download);

module.exports = { ticketAttachmentRouter, attachmentRouter };
