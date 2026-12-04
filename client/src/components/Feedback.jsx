import { AlertCircle, CheckCircle2, Inbox, LoaderCircle } from 'lucide-react';

export function Loading({ label = 'Loading…' }) {
  return <div role="status" className="feedback"><LoaderCircle className="animate-spin" size={19} />{label}</div>;
}

export function Failure({ message, retry }) {
  return <div className="notice notice-error" role="alert">
    <AlertCircle size={18} /><span>{message}</span>
    {retry && <button className="button button-small button-secondary" onClick={retry}>Try again</button>}
  </div>;
}

export function Success({ message }) {
  return <div className="notice notice-success" role="status"><CheckCircle2 size={18} />{message}</div>;
}

export function Empty({ message }) {
  return <div className="feedback"><Inbox size={20} />{message}</div>;
}

export function RequestState({ state, children }) {
  if (state.loading) return <Loading />;
  if (state.error) return <Failure message={state.error} retry={state.retry} />;
  return children(state.data);
}
