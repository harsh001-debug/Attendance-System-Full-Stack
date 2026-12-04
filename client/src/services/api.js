import axios from 'axios';

export const api = axios.create({ baseURL: '/api', timeout: 15000 });

api.interceptors.response.use(
  (response) => response.data?.data,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.startsWith('/auth/')) {
      window.dispatchEvent(new Event('attendflow:session-expired'));
    }
    return Promise.reject(error);
  },
);

export function errorMessage(error) {
  return error.response?.data?.message || 'Could not reach AttendFlow. Please try again.';
}

export const auth = {
  me: (signal) => api.get('/auth/me', { signal }),
  login: (body) => api.post('/auth/login', body),
  register: (body) => api.post('/auth/register', body),
  logout: () => api.post('/auth/logout'),
};

export const attendance = {
  today: (signal) => api.get('/attendance/today', { signal }),
  act: (action) => api.post('/attendance/' + action),
  history: (params, signal) => api.get('/attendance/history', { params, signal }),
  summary: (params, signal) => api.get('/attendance/summary', { params, signal }),
};

export const hr = {
  dashboard: (signal) => api.get('/hr/dashboard', { signal }),
  employees: (params, signal) => api.get('/hr/employees', { params, signal }),
  attendance: (params, signal) => api.get('/hr/attendance', { params, signal }),
  reports: (params, signal) => api.get('/hr/reports', { params, signal }),
};
