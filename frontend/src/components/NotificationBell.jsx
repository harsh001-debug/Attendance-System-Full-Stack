import { useEffect, useId, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useRequest } from '../hooks/useRequest.js';
import { errorMessage, notifications } from '../services/api.js';
import { duration, formatDate, formatMonth } from '../utils/format.js';
import { Failure, Loading } from './Feedback.jsx';
import RecognitionDialog from './RecognitionDialog.jsx';

export default function NotificationBell({ workspace }) {
  const panelId = useId();
  const container = useRef(null);
  const toggle = useRef(null);
  const [open, setOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const [readThrough, setReadThrough] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [dismissedMonth, setDismissedMonth] = useState(null);
  const state = useRequest(notifications.list, revision);
  const notices = state.data?.notifications ?? [];
  const celebration = state.data?.celebration;
  const isUnread = (notice) => notice.unread && notice.publishedAt > readThrough;
  const unreadCount = notices.filter(isUnread).length;

  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1);
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener('focus', refresh);
    window.addEventListener('attendflow:calendar-updated', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('attendflow:calendar-updated', refresh);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function closeOutside(event) {
      if (!container.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  async function markRead() {
    const through = notices[0]?.publishedAt;
    if (!unreadCount || through === undefined || saving) return;
    setSaving(true);
    setError('');
    try {
      await notifications.markRead(through);
      setReadThrough(through);
      state.retry();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setSaving(false);
    }
  }

  return <><div className="notifications" ref={container} onKeyDown={(event) => {
    if (event.key === 'Escape' && open) {
      setOpen(false);
      toggle.current?.focus();
    }
  }}>
    <button ref={toggle} className="icon-button notification-toggle" type="button"
      aria-label={unreadCount ? 'Important notifications, ' + unreadCount + ' unread' : 'Important notifications'}
      aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={() => {
        if (!open) {
          setError('');
          state.retry();
        }
        setOpen(!open);
      }}>
      <Bell size={20} aria-hidden="true" />
      {unreadCount > 0 && <span className="notification-count" aria-hidden="true">{unreadCount}</span>}
    </button>
    {open && <section id={panelId} className="panel notification-panel" aria-label="Important notifications">
      <div className="notification-panel-header">
        <h2>Important notifications</h2>
        {unreadCount > 0 && <button type="button" className="text-link" onClick={markRead} disabled={saving}>
          {saving ? 'Marking as read…' : 'Mark all as read'}
        </button>}
      </div>
      {(error || state.error) && <Failure message={error || state.error} retry={error ? undefined : state.retry} />}
      {state.loading && <Loading label="Loading notifications…" />}
      {state.data && (notices.length ? <ul className="notification-list">
        {notices.map((notice) => {
          const monthly = notice.type === 'MONTHLY_RECOGNITION';
          const path = monthly ? '/performance?period=month&date=' + notice.month + '-01' : '/work-calendar?date=' + notice.date;
          return <li key={monthly ? notice.month : notice.date}>
            <Link className="notification-entry" data-unread={isUnread(notice)}
              to={workspace + path} onClick={() => setOpen(false)}>
              {monthly ? <>
                <strong>Top hours in {formatMonth(notice.month)}</strong>
                <p>Congratulations to {notice.winners.join(', ')} for recording {duration(notice.minutes)}!</p>
              </> : <>
                <strong>{formatDate(notice.date)} · {notice.workingDay ? 'Working day' : 'Day off'}</strong>
                {notice.reason && <p>{notice.reason}</p>}
              </>}
              {isUnread(notice) && <span className="sr-only">Unread</span>}
            </Link>
          </li>;
        })}
      </ul> : <p className="notification-empty">You’re all caught up.</p>)}
    </section>}
  </div>
    {celebration && celebration.month !== dismissedMonth && <RecognitionDialog key={celebration.month}
      celebration={celebration} onDismiss={(month) => {
        setDismissedMonth(month);
        state.retry();
      }} />}
  </>;
}
