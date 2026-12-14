import { PRIORITY_LABELS, VERIFICATION_LABELS } from '../constants';
import type {
  SlaStatus,
  TicketPriority,
  TicketStatus,
  VerificationStatus,
} from '../types/ticket';

const STATUS_CLASS: Record<TicketStatus, string> = {
  Open: 'badge badge-status-open',
  'In Progress': 'badge badge-status-progress',
  Resolved: 'badge badge-status-resolved',
};

const SLA_CLASS: Record<SlaStatus, string> = {
  'On Track': 'badge badge-sla-ok',
  'At Risk': 'badge badge-sla-risk',
  Breached: 'badge badge-sla-breach',
  Met: 'badge badge-sla-met',
};

const PRIORITY_CLASS: Record<TicketPriority, string> = {
  URGENT: 'badge badge-priority-urgent',
  HIGH: 'badge badge-priority-high',
  MEDIUM: 'badge badge-priority-medium',
  LOW: 'badge badge-priority-low',
};

const VERIFICATION_CLASS: Record<VerificationStatus, string> = {
  PENDING: 'badge badge-verify-pending',
  ACCEPTED: 'badge badge-verify-accepted',
  REJECTED: 'badge badge-verify-rejected',
};

export function StatusBadge({ status }: { status: TicketStatus }) {
  return (
    <span className={STATUS_CLASS[status]}>
      <span className="badge-dot" aria-hidden="true" />
      {status}
    </span>
  );
}

export function SlaBadge({ status }: { status: SlaStatus }) {
  return (
    <span className={SLA_CLASS[status]}>
      <span className="badge-dot" aria-hidden="true" />
      SLA: {status}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  return (
    <span className={PRIORITY_CLASS[priority]}>
      <span className="badge-dot" aria-hidden="true" />
      {PRIORITY_LABELS[priority]}
    </span>
  );
}

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  return (
    <span className={VERIFICATION_CLASS[status]}>
      <span className="badge-dot" aria-hidden="true" />
      {VERIFICATION_LABELS[status]}
    </span>
  );
}

export function CategoryBadge({ categoryName }: { categoryName: string }) {
  return <span className="badge badge-category">{categoryName}</span>;
}

export function ActionBadge({ action }: { action: string }) {
  return <span className={`badge badge-action badge-action-${action.toLowerCase()}`}>{action}</span>;
}
