'use strict';

const env = require('./config/env');
const app = require('./app');
const db = require('./db');
const { startSlaMonitor } = require('./services/sla-monitor.service');

const port = env.port;

const server = app.listen(port, () => {
  console.log(`SINGA API berjalan di http://localhost:${port}`);
  console.log(`Health check: http://localhost:${port}/health`);
  console.log(`Base API   : http://localhost:${port}/api`);
});

startSlaMonitor();

function shutdown(signal) {
  console.log(`\nMenerima ${signal}, menutup server...`);
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
