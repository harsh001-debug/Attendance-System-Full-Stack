import { useEffect, useState } from 'react';
import { errorMessage } from '../services/api.js';

export function useRequest(request, refreshKey = 0) {
  const [state, setState] = useState({ data: null, error: '', request: null });
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    request(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ data, error: '', request });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ data: null, error: errorMessage(error), request });
      });
    return () => controller.abort();
  }, [request, revision, refreshKey]);

  return state.request === request
    ? { ...state, loading: false, retry: () => setRevision((value) => value + 1) }
    : { data: null, error: '', loading: true };
}
