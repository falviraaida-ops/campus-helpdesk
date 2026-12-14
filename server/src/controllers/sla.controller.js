'use strict';

const slaService = require('../services/sla.service');

function list(req, res) {
  const policies = slaService.listPolicies();
  res.json({ data: policies, meta: { count: policies.length } });
}

function update(req, res) {
  const policy = slaService.updatePolicy(
    req.params.priority,
    req.body?.hours,
    req.user,
    { requestId: req.id },
  );
  res.json({ data: policy });
}

module.exports = { list, update };
