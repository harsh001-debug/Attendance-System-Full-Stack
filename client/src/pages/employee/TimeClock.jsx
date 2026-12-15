import { useEffect, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine } from 'lucide-react';
import { attendance, errorMessage } from '../../services/api.js';
import { Failure, ProgressIcon, Success } from '../../components/Feedback.jsx';
import { StatusBadge } from '../../components/Presentation.jsx';
import { formatDate, formatTime } from '../../utils/format.js';

function LiveTimer({ session, serverTime, completedMinutes = 0 }) {
  const [loadedAt] = useState(Date.now);
  const [localTime, setLocalTime] = useState(loadedAt);

  useEffect(() => {
    if (!session) return;
    const timer = window.setInterval(() => setLocalTime(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [session]);

  const elapsed = session ? Math.max(0, Date.parse(serverTime) + localTime - loadedAt - Date.parse(session.checkIn)) : 0;
  const seconds = session ? Math.floor(elapsed / 1000) : completedMinutes * 60;
  const clock = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((value) => String(value).padStart(2, '0')).join(':');
  return <p className="clock-value">{clock}</p>;
}

export default function TimeClock({ data: fetchedData, refresh }) {
  const [action, setAction] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [actionData, setActionData] = useState(null);
  const data = actionData && actionData.serverTime > fetchedData.serverTime ? actionData : fetchedData;
  const current = data.openSession ?? data.today;
  const olderSession = data.openSession && data.openSession.date !== data.date;

  async function record(nextAction) {
    setAction(nextAction);
    setError('');
    setMessage('');
    try {
      setActionData(await attendance.act(nextAction));
      setMessage(nextAction === 'check-in' ? 'Check-in recorded.' : 'Check-out recorded.');
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      refresh();
      setAction('');
    }
  }

  return <section className="panel clock-card">
    <div className="section-heading">
      <div><h2>Time clock</h2><p>{formatDate(data.date)} · {data.timezone}</p></div>
      {current && <StatusBadge status={current.status} />}
    </div>
    <div className="clock-display">
      <p className="clock-label">{current?.checkOut ? 'Worked today' : 'Elapsed time'}</p>
      <LiveTimer key={data.serverTime} session={data.openSession} serverTime={data.serverTime}
        completedMinutes={current?.workingMinutes} />
      {data.scheduleReason && <p className="calendar-reason">{data.scheduleReason}</p>}
      {olderSession && <p>Open since {formatDate(data.openSession.date)}. Check out to close this session.</p>}
    </div>
    <div className="clock-details">
      <div><span>Check-in</span><strong>{formatTime(current?.checkIn, data.timezone)}</strong></div>
      <div><span>Check-out</span><strong>{formatTime(current?.checkOut, data.timezone)}</strong></div>
      <div><span>Scheduled shift</span><strong>{data.workingDay ? data.shiftStart + '–' + data.shiftEnd : 'Day off'}</strong></div>
    </div>
    <div className="clock-actions">
      <button className="button button-primary" disabled={!data.canCheckIn || Boolean(action)}
        aria-busy={action === 'check-in'} onClick={() => record('check-in')}>
        {action === 'check-in' ? <ProgressIcon /> : <ArrowDownToLine size={18} aria-hidden="true" />}
        {action === 'check-in' ? 'Checking in…' : 'Check in'}
      </button>
      <button className="button button-secondary" disabled={!data.canCheckOut || Boolean(action)}
        aria-busy={action === 'check-out'} onClick={() => record('check-out')}>
        {action === 'check-out' ? <ProgressIcon /> : <ArrowUpFromLine size={18} aria-hidden="true" />}
        {action === 'check-out' ? 'Checking out…' : 'Check out'}
      </button>
    </div>
    {message && <Success message={message} />}
    {error && <Failure message={error} />}
  </section>;
}
