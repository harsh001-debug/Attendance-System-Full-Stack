import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { statusLabels } from '../utils/format.js';
import { Empty } from './Feedback.jsx';

const palette = {
  PRESENT: '#0d8c80', HALF_DAY: '#be7a24', ABSENT: '#cf5962',
  IN_PROGRESS: '#397ec0', NOT_MARKED: '#8a9aaa', WEEK_OFF: '#aebcc8',
};

export default function StatusChart({ title, counts, statuses }) {
  const data = statuses.map((status) => ({ status, name: statusLabels[status], count: counts[status] ?? 0 }));
  const max = Math.max(0, ...data.map(({ count }) => count));
  return <section className="panel chart-panel">
    <h2>{title}</h2>
    {!max ? <Empty message="No activity to show for this period." /> :
      <div className="chart-plot">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 6, bottom: 4, right: 12, left: 0 }}>
            <CartesianGrid horizontal={false} stroke="#e6edf2" />
            <XAxis type="number" domain={[0, max]} tickCount={Math.min(max + 1, 6)}
              allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#50687b', fontSize: 11 }} />
            <YAxis type="category" dataKey="name" width={92} tickLine={false} axisLine={false}
              tick={{ fill: '#50687b', fontSize: 11 }} />
            <Tooltip cursor={{ fill: '#f0f5f8' }} />
            <Bar dataKey="count" name="Count" radius={[0, 5, 5, 0]} maxBarSize={26} isAnimationActive={false}>
              {data.map(({ status }) => <Cell key={status} fill={palette[status]} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <ul className="sr-only">{data.map(({ status, name, count }) => <li key={status}>{name} {count}</li>)}</ul>
      </div>}
  </section>;
}
