import { useEffect, useState } from 'react';
import { errorMessage } from '../services/api.js';

export function useRequest(request, refreshKey = 0) {
  const [state, setState] = useState({ data: null, error: '', request: null, revision: 0, refreshKey: 0 });
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    request(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ data, error: '', request, revision, refreshKey });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState((previous) => ({
          data: previous.request === request ? previous.data : null,
          error: errorMessage(error), request, revision, refreshKey,
        }));
      });
    return () => controller.abort();
  }, [request, revision, refreshKey]);

  const sameRequest = state.request === request;
  const settled = sameRequest && state.revision === revision && state.refreshKey === refreshKey;
  const data = sameRequest ? state.data : null;
  return {
    data,
    error: settled ? state.error : '',
    loading: Boolean(request) && !settled && data === null,
    retry: () => setRevision((value) => value + 1),
  };
}
