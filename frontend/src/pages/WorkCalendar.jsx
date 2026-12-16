import { useCallback, useState } from 'react';
import { Bell } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Failure, Loading, ProgressIcon, RequestState, Success } from '../components/Feedback.jsx';
import { MonthFilter } from '../components/Filters.jsx';
import { PageHeading } from '../components/Presentation.jsx';
import { useAuth } from '../context/authContext.js';
import { useRequest } from '../hooks/useRequest.js';
import { errorMessage, workCalendar } from '../services/api.js';
import { currentMonth, formatDate, formatMonth } from '../utils/format.js';

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const dayLabel = (workingDay) => workingDay ? 'Working day' : 'Day off';
const dateFormat = /^20\d{2}-(0[1-9]|1[0-2])-\d{2}$/;
const monthFormat = /^20\d{2}-(0[1-9]|1[0-2])$/;

function MonthGrid({ days, today, month, selected, saving, onSelect }) {
  const offset = (new Date(days[0].date + 'T00:00:00Z').getUTCDay() + 6) % 7;
  return <div className="calendar-grid" role="group" aria-label={formatMonth(month)}>
    {weekdays.map((name) => <span key={name} className="calendar-weekday">{name}</span>)}
    {weekdays.slice(0, offset).map((name) => <span key={'empty-' + name} aria-hidden="true" />)}
    {days.map((day) => <button key={day.date} className="calendar-day" type="button" data-working={day.workingDay}
      aria-current={day.date === today ? 'date' : undefined} disabled={saving}
      onClick={() => onSelect(day.date)} aria-pressed={day.date === selected}
      aria-label={formatDate(day.date) + ', ' + dayLabel(day.workingDay) + (day.important ? ', important update' : '')}>
      <strong>{Number(day.date.slice(-2))}</strong>
      <small>{dayLabel(day.workingDay)}</small>
      {day.reason && <span className="calendar-reason-preview">{day.reason}</span>}
      {day.important
        ? <Bell className="calendar-important" size={13} aria-hidden="true" />
        : day.customized && <span className="calendar-customized" title="Set by HR" aria-hidden="true" />}
    </button>)}
  </div>;
}

function DayDetails({ day }) {
  return <div>
    <h2>{formatDate(day.date)}</h2>
    <p className="muted">{dayLabel(day.workingDay)} · {day.customized ? 'Set by HR' : 'Default schedule'}</p>
    {day.reason && <p className="calendar-reason">{day.reason}</p>}
  </div>;
}

function DayEditor({ day, saving, error, onSave }) {
  const savedSetting = day.customized ? (day.workingDay ? 'working' : 'off') : 'default';
  const [setting, setSetting] = useState(savedSetting);
  const [reason, setReason] = useState(day.reason);
  const [important, setImportant] = useState(day.important);
  const changed = setting !== savedSetting || (setting !== 'default' && (reason.trim() !== day.reason || important !== day.important));

  return <form className="panel calendar-editor" onSubmit={(event) => {
    event.preventDefault();
    if (saving || !changed) return;
    onSave(day.date, { setting, reason: reason.trim(), important });
  }}>
    <div>
      <h2>{formatDate(day.date)}</h2>
      <p className="muted">{dayLabel(day.workingDay)} · {day.customized ? 'Set by HR' : 'Default schedule'}</p>
    </div>
    <label className="field">Schedule for this date
      <select value={setting} onChange={(event) => setSetting(event.target.value)} disabled={saving}>
        <option value="default">Use default schedule</option>
        <option value="working">Working day</option>
        <option value="off">Day off</option>
      </select>
    </label>
    {setting !== 'default' && <>
      <label className="field">Reason (optional)
        <textarea maxLength={240} value={reason} onChange={(event) => setReason(event.target.value)} disabled={saving} />
      </label>
      <label className="calendar-important-toggle">
        <input type="checkbox" checked={important} onChange={(event) => setImportant(event.target.checked)} disabled={saving} />
        <span>Mark as important<br /><small className="muted">Show this update in everyone’s notification bell.</small></span>
      </label>
    </>}
    {error && <Failure message={error} />}
    <button type="submit" className="button button-primary" disabled={saving || !changed} aria-busy={saving}>
      {saving && <ProgressIcon />}
      {saving ? 'Saving…' : 'Save schedule'}
    </button>
  </form>;
}

export default function WorkCalendar() {
  const { user, timezone } = useAuth();
  const editable = user.role === 'HR';
  const [search, setSearch] = useSearchParams();
  const selectedDate = search.get('date');
  const requestedMonth = dateFormat.test(selectedDate ?? '') ? selectedDate.slice(0, 7) : search.get('month');
  const month = monthFormat.test(requestedMonth ?? '') ? requestedMonth : currentMonth(timezone);
  const [saving, setSaving] = useState(false);
  const [updatedDay, setUpdatedDay] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const request = useCallback((signal) => workCalendar.month(month, signal), [month]);
  const state = useRequest(request, selectedDate);
  const savedDays = state.data?.days;
  const days = updatedDay && updatedDay.snapshot === savedDays
    ? savedDays.map((day) => day.date === updatedDay.day.date ? updatedDay.day : day)
    : savedDays;
  const selected = days?.find((day) => day.date === (selectedDate ?? state.data.today)) ?? days?.[0];

  function select(params) {
    setSearch(params, { replace: true });
    setNotice('');
    setError('');
  }

  async function save(date, settings) {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const { day } = await workCalendar.save(date, settings);
      setUpdatedDay({ day, snapshot: savedDays });
      window.dispatchEvent(new Event('attendflow:calendar-updated'));
      setNotice(formatDate(date) + ' saved as ' + (day.workingDay ? 'a working day.' : 'a day off.'));
      state.retry();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setSaving(false);
    }
  }

  return <>
    <PageHeading title="Work calendar" description={editable
      ? 'Set working days and days off for everyone. The default schedule is Monday to Friday.'
      : 'See scheduled working days and days off for your organization.'} />
    {notice && <Success message={notice} />}
    <div className="calendar-layout">
      <section className="panel calendar-panel">
        <div className="calendar-toolbar">
          <MonthFilter value={month} disabled={saving} onChange={(value) => select({ month: value })} />
          <div className="calendar-legend" aria-label="Calendar legend">
            <span><i className="calendar-working" aria-hidden="true" />Working day</span>
            <span><i aria-hidden="true" />Day off</span>
          </div>
        </div>
        <RequestState state={state} fallback={<Loading label="Loading work calendar…" />}>{({ today }) =>
          <MonthGrid days={days} today={today} month={month} selected={selected.date}
            saving={saving} onSelect={(date) => select({ date })} />
        }</RequestState>
      </section>
      {selected && (editable
        ? <DayEditor key={JSON.stringify(selected)} day={selected} saving={saving} error={error} onSave={save} />
        : <section className="panel calendar-editor" aria-label="Selected date"><DayDetails day={selected} /></section>)}
    </div>
  </>;
}
