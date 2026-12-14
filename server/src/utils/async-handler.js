'use strict';

/**
 * Membungkus handler async agar error yang dilempar (termasuk dari await)
 * diteruskan ke global error handler Express, bukan menjadi unhandled rejection.
 */
function asyncHandler(handler) {
  return function wrapped(req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
