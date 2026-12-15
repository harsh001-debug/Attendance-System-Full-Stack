import { AlertCircle, CheckCircle2, Inbox, LoaderCircle } from 'lucide-react';

export function ProgressIcon({ size = 18 }) {
  return <LoaderCircle aria-hidden="true" className="shrink-0 motion-safe:animate-spin" size={size} />;
}

export function Loading({ label = 'Loading…' }) {
  return <div role="status" className="feedback"><ProgressIcon size={20} />{label}</div>;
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

export function RequestState({ state, fallback = <Loading />, children }) {
  if (state.loading) return fallback;
  if (state.error && !state.data) return <Failure message={state.error} retry={state.retry} />;
  return <>
    {state.error && <Failure message={state.error} retry={state.retry} />}
    {children(state.data)}
  </>;
}
