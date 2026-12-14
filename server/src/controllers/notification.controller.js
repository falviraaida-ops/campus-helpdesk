'use strict';

const notificationService = require('../services/notification.service');
const { ValidationError, NotFoundError } = require('../utils/errors');

function parseId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError('ID notifikasi tidak valid.', [
      { field: 'id', message: 'harus bilangan bulat positif' },
    ]);
  }
  return id;
}

function list(req, res) {
  const unreadOnly = req.query.unread === 'true';
  const notifications = notificationService.listNotifications(req.user.id, { unreadOnly });
  res.json({
    data: notifications,
    meta: {
      count: notifications.length,
      unread: notificationService.unreadCount(req.user.id),
    },
  });
}

function unreadCount(req, res) {
  res.json({ data: { unread: notificationService.unreadCount(req.user.id) } });
}

function markRead(req, res) {
  const updated = notificationService.markRead(parseId(req.params.id), req.user.id);
  if (!updated) {
    throw new NotFoundError('Notifikasi tidak ditemukan.');
  }
  res.json({ data: { id: parseId(req.params.id), isRead: true } });
}

function markAllRead(req, res) {
  const updated = notificationService.markAllRead(req.user.id);
  res.json({ data: { updated } });
}

module.exports = { list, unreadCount, markRead, markAllRead };
