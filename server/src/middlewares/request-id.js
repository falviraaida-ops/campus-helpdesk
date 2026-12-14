'use strict';

const crypto = require('node:crypto');

function requestId(req, res, next) {
  const incoming = req.headers['x-request-id'];
  req.id = typeof incoming === 'string' && incoming.length > 0
    ? incoming
    : `req_${crypto.randomUUID()}`;

  res.setHeader('x-request-id', req.id);
  next();
}

module.exports = requestId;
