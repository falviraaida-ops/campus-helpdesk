'use strict';

require('./config/env');
const express = require('express');
const cors = require('cors');
const db = require('./db');
const requestId = require('./middlewares/request-id');
const { notFoundHandler, errorHandler } = require('./middlewares/error.middleware');
const routes = require('./routes');

const app = express();

const DEFAULT_CORS_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://[::1]:5173',
];
const allowedOrigins = (process.env.CORS_ORIGINS || DEFAULT_CORS_ORIGINS.join(','))
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable('x-powered-by');
app.use(cors({
  origin(origin, callback) {
    // Request non-browser (curl/test) tidak mengirim Origin dan tetap diizinkan.
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }
    callback(null, false);
  },
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
}));
app.use(requestId);
app.use(express.json());

app.get('/health', (req, res) => {
  const row = db.prepare('SELECT 1 AS ok').get();
  res.json({
    status: row.ok === 1 ? 'ok' : 'error',
    database: 'connected',
    request_id: req.id,
  });
});

app.use('/api', routes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
