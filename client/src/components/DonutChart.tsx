interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  segments: DonutSegment[];
  centerValue: number;
  centerLabel: string;
}

export function DonutChart({ segments, centerValue, centerLabel }: DonutChartProps) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  let cursor = 0;

  const stops = segments.map((segment) => {
    const start = total > 0 ? (cursor / total) * 100 : 0;
    cursor += segment.value;
    const end = total > 0 ? (cursor / total) * 100 : 0;
    return `${segment.color} ${start}% ${end}%`;
  });

  const gradient = total > 0
    ? `conic-gradient(${stops.join(', ')})`
    : 'conic-gradient(#eceee7 0% 100%)';

  return (
    <div className="donut-layout">
      <div className="donut" style={{ background: gradient }}>
        <div className="donut-hole">
          <span className="donut-value">{centerValue}</span>
          <span className="donut-label">{centerLabel}</span>
        </div>
      </div>

      <ul className="donut-legend">
        {segments.map((segment) => (
          <li key={segment.label}>
            <span className="legend-dot" style={{ background: segment.color }} aria-hidden="true" />
            <span className="legend-label">{segment.label}</span>
            <span className="legend-percent">
              {total > 0 ? Math.round((segment.value / total) * 100) : 0}%
            </span>
            <span className="legend-value">{segment.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
