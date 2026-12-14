import { Icon, type IconName } from './Icon';

export type StatTone = 'cream' | 'sage' | 'blue' | 'peach';

interface StatCardProps {
  label: string;
  value: number | string;
  hint: string;
  icon: IconName;
  tone: StatTone;
}

export function StatCard({ label, value, hint, icon, tone }: StatCardProps) {
  return (
    <article className={`stat-card stat-card-${tone}`}>
      <div className="stat-card-top">
        <span className="stat-card-icon">
          <Icon name={icon} size={21} />
        </span>
        <span className="stat-card-label">{label}</span>
      </div>
      <p className="stat-card-value">{value}</p>
      <p className="stat-card-hint">{hint}</p>
    </article>
  );
}
