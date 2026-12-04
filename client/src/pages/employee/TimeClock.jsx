import { useEffect, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Clock3 } from 'lucide-react';
import { attendance, errorMessage } from '../../services/api.js';
import { Failure, Success } from '../../components/Feedback.jsx';
import { StatusBadge } from '../../components/Presentation.jsx';
import { formatDate, formatTime } from '../../utils/format.js';

function LiveTimer({ session, serverTime }) {
  const [loadedAt] = useState(Date.now);
  const [localTime, setLocalTime] = useState(loadedAt);

  useEffect(() => {
    if (!session) return;
    const timer = window.setInterval(() => setLocalTime(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [session]);

  const elapsed = session ? Math.max(0, Date.parse(serverTime) + localTime - loadedAt - Date.parse(session.checkIn)) : 0;
  const seconds = session ? Math.floor(elapsed / 1000) : 0;
  const clock = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((value) => String(value).padStart(2, '0')).join(':');
  return <p className="clock-value" aria-label="Live elapsed time">{clock}</p>;
}

function clockNote({ openSession, date, today }) {
  if (openSession?.date !== undefined && openSession.date !== date) {
    return 'Open since ' + formatDate(openSession.date) + '. Check out to close this session.';
  }
  if (openSession) return 'Your session is active. Check out when you finish work.';
  if (today?.checkOut) return 'Your attendance for today is complete.';
  if (today?.status === 'WEEK_OFF') return 'Today is a scheduled day off.';
  return 'Check in when you start work.';
}

export default function TimeClock({ data: fetchedData, refresh }) {
  const [action, setAction] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [actionData, setActionData] = useState(null);
  const data = actionData && actionData.serverTime > fetchedData.serverTime ? actionData : fetchedData;
  const current = data.openSession ?? data.today;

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
      <div className="section-title"><span className="metric-icon tone-teal"><Clock3 size={18} /></span>
        <div><h2>Time clock</h2><p>{formatDate(data.date)} · {data.timezone}</p></div></div>
      {current && <StatusBadge status={current.status} />}
    </div>
    <div className="clock-display">
      <p className="clock-label">Current session</p>
      <LiveTimer key={data.serverTime} session={data.openSession} serverTime={data.serverTime} />
      <p>{clockNote(data)}</p>
    </div>
    <div className="clock-details">
      <div><span>Check-in</span><strong>{formatTime(current?.checkIn, data.timezone)}</strong></div>
      <div><span>Check-out</span><strong>{formatTime(current?.checkOut, data.timezone)}</strong></div>
      <div><span>Scheduled shift</span><strong>{data.shiftStart}–{data.shiftEnd}</strong></div>
    </div>
    <div className="clock-actions">
      <button className="button button-primary" disabled={!data.canCheckIn || Boolean(action)} onClick={() => record('check-in')}>
        <ArrowDownToLine size={18} />{action === 'check-in' ? 'Checking in…' : 'Check in'}
      </button>
      <button className="button button-secondary" disabled={!data.canCheckOut || Boolean(action)} onClick={() => record('check-out')}>
        <ArrowUpFromLine size={18} />{action === 'check-out' ? 'Checking out…' : 'Check out'}
      </button>
    </div>
    {message && <Success message={message} />}
    {error && <Failure message={error} />}
  </section>;
}
