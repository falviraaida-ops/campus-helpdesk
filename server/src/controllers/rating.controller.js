'use strict';

const ratingService = require('../services/rating.service');
const { validateRating } = require('../validators/rating.validator');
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

function get(req, res) {
  const rating = ratingService.getRating(parseTicketId(req.params.ticketId), req.user);
  res.json({ data: rating });
}

function create(req, res) {
  const payload = validateRating(req.body || {});
  const rating = ratingService.addRating(
    parseTicketId(req.params.ticketId),
    payload,
    req.user,
    { requestId: req.id },
  );
  res.status(201).json({ data: rating });
}

module.exports = { get, create };
