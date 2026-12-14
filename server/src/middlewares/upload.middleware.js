'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const multer = require('multer');
const {
  ATTACHMENT_LIMIT_BYTES,
  ATTACHMENT_ALLOWED_MIME_TYPES,
} = require('../config/constants');
const { ValidationError } = require('../utils/errors');

const defaultUploadDir = path.join(__dirname, '..', '..', 'uploads');
const uploadDir = path.resolve(process.env.UPLOAD_DIR || defaultUploadDir);
fs.mkdirSync(uploadDir, { recursive: true });

const EXTENSIONS = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'application/pdf': '.pdf',
};

const storage = multer.diskStorage({
  destination(req, file, callback) {
    callback(null, uploadDir);
  },
  filename(req, file, callback) {
    const extension = EXTENSIONS[file.mimetype] || path.extname(file.originalname).toLowerCase();
    callback(null, `${crypto.randomUUID()}${extension}`);
  },
});

function fileFilter(req, file, callback) {
  if (!ATTACHMENT_ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    callback(new ValidationError('Format lampiran tidak didukung.', [
      { field: 'attachment', message: 'hanya JPG, JPEG, PNG, atau PDF yang diperbolehkan' },
    ]));
    return;
  }
  callback(null, true);
}

const uploader = multer({
  storage,
  fileFilter,
  limits: { fileSize: ATTACHMENT_LIMIT_BYTES, files: 5 },
});

const ticketCreateUpload = uploader.fields([
  { name: 'attachment', maxCount: 1 },
  { name: 'files', maxCount: 5 },
]);

const attachmentUpload = uploader.fields([
  { name: 'attachment', maxCount: 1 },
  { name: 'files', maxCount: 5 },
]);

function collectFiles(req) {
  if (!req.files) return [];
  if (Array.isArray(req.files)) return req.files;
  return Object.values(req.files).flat();
}

function removeUploadedFiles(files = []) {
  for (const file of files) {
    if (!file?.path) continue;
    try {
      fs.unlinkSync(file.path);
    } catch {
      // File mungkin sudah dihapus; tidak perlu menghentikan error utama.
    }
  }
}

function resolveStoredPath(storedName) {
  const resolved = path.resolve(uploadDir, storedName);
  if (!resolved.startsWith(`${uploadDir}${path.sep}`)) {
    throw new ValidationError('Nama file lampiran tidak valid.');
  }
  return resolved;
}

module.exports = {
  uploadDir,
  ticketCreateUpload,
  attachmentUpload,
  collectFiles,
  removeUploadedFiles,
  resolveStoredPath,
};
