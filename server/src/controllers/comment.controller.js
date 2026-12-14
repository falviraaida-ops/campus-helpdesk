'use strict';

const commentService = require('../services/comment.service');
const { validateComment } = require('../validators/comment.validator');
const { ValidationError } = require('../utils/errors');

function parseTicketId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError('ID tiket tidak valid.', [
      { field: 'id', message: 'harus bilangan bulat positif' },
    ]);
  }
  return id;
}

function list(req, res) {
  const comments = commentService.listComments(parseTicketId(req.params.ticketId), req.user);
  res.json({ data: comments, meta: { count: comments.length } });
}

function create(req, res) {
  const payload = validateComment(req.body || {});
  const comment = commentService.addComment(
    parseTicketId(req.params.ticketId),
    payload,
    req.user,
    { requestId: req.id },
  );
  res.status(201).json({ data: comment });
}

module.exports = { list, create };
