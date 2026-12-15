import { useEffect, useRef, useState } from 'react';
import { Failure, ProgressIcon } from '../../components/Feedback.jsx';
import { errorMessage, hr } from '../../services/api.js';
import { formatDate } from '../../utils/format.js';

export default function LeaveDeductionEditor({ row, latestDate, onClose, onSave }) {
  const dialog = useRef(null);
  const bulk = !row;
  const original = row?.manualLeaveType ?? '';
  const [type, setType] = useState(original);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const amount = row?.automaticLeaveDeduction ?? null;
  const automatic = amount === null ? 'pending' : amount + (amount === 1 ? ' day' : ' days');
  const canSave = type !== original;

  useEffect(() => {
    const panel = dialog.current;
    panel.showModal();
    return () => panel.close();
  }, []);

  function close() {
    dialog.current.close();
    onClose();
  }

  async function save(event) {
    event.preventDefault();
    if (saving || !canSave) return;
    const date = bulk ? new FormData(event.currentTarget).get('date') : row.date;
    setSaving(true);
    setError('');
    try {
      const batch = bulk
        ? await hr.applyBulkLeaveDeduction(date, type)
        : await hr.saveLeaveDeduction(row.employee._id, date, type);
      dialog.current.close();
      onSave(type, batch);
    } catch (error) {
      setError(errorMessage(error));
      setSaving(false);
    }
  }

  return <dialog ref={dialog} className="deduction-dialog panel" aria-labelledby="deduction-heading"
    aria-describedby="deduction-scope" onCancel={(event) => {
    event.preventDefault();
    if (!saving) close();
  }}>
    <h2 id="deduction-heading">{bulk ? 'Set deduction for all employees' : 'Set leave deduction'}</h2>
    <p className="muted" id="deduction-scope">{bulk
      ? 'Applies to all employees who had joined by the selected date, regardless of filters. Existing deductions for that date are replaced.'
      : row.employee.name + ' · ' + formatDate(row.date)}</p>
    <form onSubmit={save} className="deduction-form">
      {bulk && <label className="field">Date
        <input type="date" name="date" min="2000-01-01" max={latestDate} required disabled={saving} />
      </label>}
      <label className="field">Deduction
        <select value={type} onChange={(event) => setType(event.target.value)} disabled={saving}>
          <option value="" disabled={bulk}>{bulk ? 'Choose a deduction' : 'Use automatic deduction (' + automatic + ')'}</option>
          <option value="HALF_DAY">Half day (0.5 days)</option>
          <option value="FULL_DAY">Full day (1 day)</option>
        </select>
      </label>
      {error && <Failure message={error} />}
      <div className="deduction-actions">
        <button className="button button-secondary" type="button" onClick={close} disabled={saving}>Cancel</button>
        <button className="button button-primary" disabled={saving || !canSave} aria-busy={saving}>
          {saving && <ProgressIcon />}{saving ? 'Saving…' : bulk ? 'Apply to all employees' : 'Save deduction'}
        </button>
      </div>
    </form>
  </dialog>;
}
