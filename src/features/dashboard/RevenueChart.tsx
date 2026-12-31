import type { TrendPoint } from '../../types/dashboard';

interface RevenueChartProps {
  data: TrendPoint[];
}

function pointsFor(values: number[], width: number, height: number, maxValue: number) {
  const left = 38;
  const right = width - 14;
  const top = 18;
  const bottom = height - 28;
  return values.map((value, index) => {
    const x = left + (index * (right - left)) / Math.max(values.length - 1, 1);
    const y = bottom - (value / maxValue) * (bottom - top);
    return { x, y };
  });
}

function pathFrom(points: { x: number; y: number }[]) {
  return points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');
}

export function RevenueChart({ data }: RevenueChartProps) {
  const width = 720;
  const height = 250;
  const maxValue = Math.max(1, ...data.flatMap((point) => [point.sales, point.purchases])) * 1.15;
  const salesPoints = pointsFor(data.map((point) => point.sales), width, height, maxValue);
  const purchasePoints = pointsFor(data.map((point) => point.purchases), width, height, maxValue);
  const salesPath = pathFrom(salesPoints);
  const purchasesPath = pathFrom(purchasePoints);
  const bottom = height - 28;
  const salesArea = `${salesPath} L ${salesPoints[salesPoints.length - 1]?.x ?? width} ${bottom} L ${salesPoints[0]?.x ?? 0} ${bottom} Z`;
  const gridYs = [36, 82, 128, 174, 220];

  return (
    <div className="chart-wrap">
      <svg className="revenue-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Sales and purchase trend chart">
        <defs>
          <linearGradient id="salesArea" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#19765d" stopOpacity="0.17" />
            <stop offset="100%" stopColor="#19765d" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        {gridYs.map((y) => <line key={y} x1="38" x2={width - 14} y1={y} y2={y} className="chart-grid" />)}
        <path d={salesArea} fill="url(#salesArea)" />
        <path d={purchasesPath} className="chart-line chart-line--purchase" />
        <path d={salesPath} className="chart-line chart-line--sales" />
        {salesPoints.map((point, index) => (
          <circle key={`s-${index}`} cx={point.x} cy={point.y} r="3.7" className="chart-point chart-point--sales" />
        ))}
        {data.map((point, index) => {
          const x = 38 + (index * (width - 52)) / Math.max(data.length - 1, 1);
          return <text key={point.label} x={x} y={height - 5} textAnchor="middle" className="chart-label">{point.label}</text>;
        })}
        <text x="0" y="40" className="chart-y-label">₹60k</text>
        <text x="0" y="132" className="chart-y-label">₹30k</text>
        <text x="0" y="222" className="chart-y-label">₹0</text>
      </svg>
    </div>
  );
}
