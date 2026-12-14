'use strict';

const attachmentService = require('../services/attachment.service');
const { collectFiles, removeUploadedFiles } = require('../middlewares/upload.middleware');
const { ValidationError } = require('../utils/errors');

function parseId(rawId, label = 'tiket') {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError(`ID ${label} tidak valid.`, [
      { field: 'id', message: 'harus bilangan bulat positif' },
    ]);
  }
  return id;
}

function list(req, res) {
  const attachments = attachmentService.listAttachments(
    parseId(req.params.ticketId),
    req.user,
  );
  res.json({ data: attachments, meta: { count: attachments.length } });
}

function create(req, res) {
  const files = collectFiles(req);
  try {
    const attachments = attachmentService.addAttachments(
      parseId(req.params.ticketId),
      files,
      req.user,
      { requestId: req.id },
    );
    res.status(201).json({ data: attachments });
  } catch (error) {
    removeUploadedFiles(files);
    throw error;
  }
}

function download(req, res) {
  const info = attachmentService.getDownloadInfo(parseId(req.params.id, 'lampiran'), req.user);
  res.setHeader('Content-Type', info.mimeType);
  res.setHeader(
    'Content-Disposition',
    `inline; filename*=UTF-8''${encodeURIComponent(info.originalName)}`,
  );
  res.sendFile(info.path);
}

module.exports = { list, create, download };
