import { useEffect, useId, useRef, useState } from 'react';
import { Trophy } from 'lucide-react';
import { errorMessage, notifications } from '../services/api.js';
import { duration, formatMonth } from '../utils/format.js';
import { Failure, ProgressIcon } from './Feedback.jsx';

export default function RecognitionDialog({ celebration, onDismiss }) {
  const headingId = useId();
  const dialog = useRef(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const panel = dialog.current;
    panel.showModal();
    return () => panel.close();
  }, []);

  async function dismiss() {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      await notifications.dismissRecognition(celebration.month);
      onDismiss(celebration.month);
    } catch (failure) {
      setError(errorMessage(failure));
      setSaving(false);
    }
  }

  return <dialog ref={dialog} className="deduction-dialog panel" aria-labelledby={headingId} onCancel={(event) => {
    event.preventDefault();
    dismiss();
  }}>
    <div className="mb-4 inline-flex rounded-xl bg-[#fff1d8] p-3 text-[#885719]">
      <Trophy size={24} aria-hidden="true" />
    </div>
    <h2 id={headingId}>Congratulations on leading the month!</h2>
    <p className="muted">You recorded {duration(celebration.minutes)} in {formatMonth(celebration.month)},
      earning the top spot for completed work hours. Great work!</p>
    {error && <div className="mt-4"><Failure message={error} /></div>}
    <button className="button button-primary mt-5" type="button" onClick={dismiss} disabled={saving}>
      {saving && <ProgressIcon />}{saving ? 'Saving…' : 'Continue'}
    </button>
  </dialog>;
}
