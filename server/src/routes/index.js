'use strict';

const express = require('express');
const authRoutes = require('./auth.routes');
const ticketRoutes = require('./ticket.routes');
const categoryRoutes = require('./category.routes');
const commentRoutes = require('./comment.routes');
const ratingRoutes = require('./rating.routes');
const { ticketAttachmentRouter, attachmentRouter } = require('./attachment.routes');
const notificationRoutes = require('./notification.routes');
const userRoutes = require('./user.routes');
const slaRoutes = require('./sla.routes');
const auditRoutes = require('./audit.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/categories', categoryRoutes);
router.use('/tickets/:ticketId/comments', commentRoutes);
router.use('/tickets/:ticketId/attachments', ticketAttachmentRouter);
router.use('/tickets/:ticketId/ratings', ratingRoutes);
router.use('/tickets', ticketRoutes);
router.use('/attachments', attachmentRouter);
router.use('/notifications', notificationRoutes);
router.use('/users', userRoutes);
router.use('/sla-policies', slaRoutes);
router.use('/audit-logs', auditRoutes);

module.exports = router;
