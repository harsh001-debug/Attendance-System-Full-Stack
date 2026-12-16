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
  requestSignupCode: (body) => api.post('/auth/register/code', body, { timeout: 30000 }),
  register: (body) => api.post('/auth/register', body),
  logout: () => api.post('/auth/logout'),
};

export const attendance = {
  today: (signal) => api.get('/attendance/today', { signal }),
  act: (action) => api.post('/attendance/' + action),
  history: (params, signal) => api.get('/attendance/history', { params, signal }),
  summary: (params, signal) => api.get('/attendance/summary', { params, signal }),
};

export const workCalendar = {
  month: (month, signal) => api.get('/work-calendar', { params: { month }, signal }),
  save: (date, { setting, reason, important }) => {
    const path = '/hr/work-calendar/' + encodeURIComponent(date);
    return setting === 'default' ? api.delete(path) : api.put(path, { workingDay: setting === 'working', reason, important });
  },
};

export const notifications = {
  list: (signal) => api.get('/notifications', { signal }),
  markRead: (through) => api.put('/notifications/read', { through }),
  dismissRecognition: (month) => api.put('/notifications/recognition/' + encodeURIComponent(month)),
};

export const performance = {
  rankings: (params, signal) => api.get('/performance', { params, signal }),
};

export const hr = {
  dashboard: (signal) => api.get('/hr/dashboard', { signal }),
  employees: (params, signal) => api.get('/hr/employees', { params, signal }),
  attendance: (params, signal) => api.get('/hr/attendance', { params, signal }),
  reports: (params, signal) => api.get('/hr/reports', { params, signal }),
  applyBulkLeaveDeduction: (date, type) => api.put('/hr/leave-deductions/bulk', { date, type }),
  saveLeaveDeduction: (employee, date, type) => {
    const path = '/hr/leave-deductions/' + encodeURIComponent(employee) + '/' + encodeURIComponent(date);
    return type ? api.put(path, { type }) : api.delete(path);
  },
};
