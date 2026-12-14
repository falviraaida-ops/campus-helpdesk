'use strict';

const { TICKET_STATUS, AUDIT_ACTION } = require('../config/constants');
const { InvalidStateTransitionError } = require('../utils/errors');

const TRANSITIONS = Object.freeze({
  [TICKET_STATUS.OPEN]: Object.freeze({
    [TICKET_STATUS.IN_PROGRESS]: AUDIT_ACTION.CLAIM,
  }),
  [TICKET_STATUS.IN_PROGRESS]: Object.freeze({
    [TICKET_STATUS.RESOLVED]: AUDIT_ACTION.RESOLVE,
  }),
  [TICKET_STATUS.RESOLVED]: Object.freeze({}),
});

function getTransitionAction(from, to) {
  const allowed = TRANSITIONS[from];
  return allowed ? allowed[to] ?? null : null;
}

function assertCanTransition(from, to) {
  const action = getTransitionAction(from, to);
  if (!action) {
    throw new InvalidStateTransitionError(from, to);
  }
  return action;
}

module.exports = { TRANSITIONS, getTransitionAction, assertCanTransition };
