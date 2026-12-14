'use strict';

const categoryService = require('../services/category.service');
const { validateCategory } = require('../validators/category.validator');

function list(req, res) {
  const activeOnly = req.query.active === 'true';
  const categories = activeOnly
    ? categoryService.listActiveCategories()
    : categoryService.listCategories();
  res.json({ data: categories, meta: { count: categories.length } });
}

function create(req, res) {
  const payload = validateCategory(req.body || {});
  const category = categoryService.createCategory(payload, req.user, { requestId: req.id });
  res.status(201).json({ data: category });
}

function update(req, res) {
  const payload = validateCategory(req.body || {}, { requireCode: false });
  const category = categoryService.updateCategory(req.params.code, payload, req.user, {
    requestId: req.id,
  });
  res.json({ data: category });
}

module.exports = { list, create, update };
