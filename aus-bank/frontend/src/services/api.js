/**
 * api.js
 * ---------------------------------------------------------------------------
 * The single data-access contract for AUS BANK. Every screen imports `api`
 * from here. All calls go to the Spring Boot backend over axios. Authentication
 * is real: email + password, then an emailed one-time code.
 */
import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8088/api';

export const TOKEN_KEY = 'ausbank.token';
export const USER_KEY = 'ausbank.user';

export const http = axios.create({ baseURL: BASE_URL, headers: { 'Content-Type': 'application/json' } });

http.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (res) => res.data,
  (error) => {
    const message =
      error?.response?.data?.message || error?.message || 'Something went wrong. Please try again.';
    return Promise.reject(new Error(message));
  },
);

const q = (obj = {}) =>
  Object.entries(obj)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

const api = {
  /* -------------------------------- auth ---------------------------------- */
  login: (body) => http.post('/auth/login', body),
  verifyOtp: (body) => http.post('/auth/verify-otp', body),
  register: (body) => http.post('/auth/register', body),
  forgotPassword: (body) => http.post('/auth/forgot-password', body),
  resetPassword: (body) => http.post('/auth/reset-password', body),
  resendOtp: (body) => http.post('/auth/resend-otp', body),

  /* ------------------------------- profile -------------------------------- */
  getProfile: () => http.get('/profile'),
  updateProfile: (body) => http.put('/profile', body),

  /* ------------------------------ customer -------------------------------- */
  getAccounts: (customerId) => http.get(`/accounts?${q({ customerId })}`),
  getTransactions: (customerId, f = {}) => http.get(`/transactions?${q({ customerId, ...f })}`),
  createTransfer: (body) => http.post('/transfers', body),

  /* --------------------- account-to-account transfers --------------------- */
  validateBeneficiary: (accountNumber) => http.post('/transfers/validate', { accountNumber }),
  previewTransfer: (body) => http.post('/transfers/preview', body),
  confirmTransfer: (body) => http.post('/transfers/confirm', body),
  requestTransferOtp: () => http.post('/transfers/otp'),
  getTransferHistory: (f = {}) => http.get(`/transfers/history?${q(f)}`),
  getTransfer: (id) => http.get(`/transfers/${id}`),
  getTransferReceipt: (id) => http.get(`/transfers/${id}/receipt`),

  getBeneficiaries: (customerId) => http.get(`/beneficiaries?${q({ customerId })}`),
  addBeneficiary: (customerId, body) => http.post('/beneficiaries', { customerId, ...body }),
  verifyBeneficiary: (id) => http.patch(`/beneficiaries/${id}/verify`),
  removeBeneficiary: (id) => http.delete(`/beneficiaries/${id}`),

  getLoans: (customerId) => http.get(`/loans?${q({ customerId })}`),
  applyLoan: (customerId, body) => http.post('/loans', { customerId, ...body }),

  getNotifications: (customerId) => http.get(`/notifications?${q({ customerId })}`),
  markNotificationRead: (id) => http.patch(`/notifications/${id}/read`),
  markAllNotificationsRead: (customerId) => http.patch(`/notifications/read-all?${q({ customerId })}`),

  getKyc: (customerId) => http.get(`/kyc?${q({ customerId })}`),
  uploadKyc: (customerId, body) => http.post('/kyc', { customerId, ...body }),

  /* ------------------------------- employee ------------------------------- */
  getEmployeeOverview: () => http.get('/employee/overview'),
  getCustomers: () => http.get('/employee/customers'),
  getApprovals: () => http.get('/employee/approvals'),
  getKycQueue: () => http.get('/employee/kyc-queue'),
  decideKyc: (id, decision, remarks) => http.patch(`/employee/kyc/${id}/decision`, { decision, remarks }),
  decideLoan: (id, decision, remarks) => http.patch(`/employee/loans/${id}/decision`, { decision, remarks }),

  /* -------------------- employee self-service profile --------------------- */
  // Identity is always taken from the JWT, so no id is ever sent from the client.
  getEmployeeProfile: () => http.get('/employee/profile'),
  updateEmployeeProfile: (body) => http.put('/employee/profile', body),
  requestEmployeeContactChange: (field, value) => http.post('/employee/profile/contact-change', { field, value }),
  confirmEmployeeContactChange: (field, value, code) =>
    http.post('/employee/profile/contact-change/confirm', { field, value, code }),
  changeEmployeePassword: (body) => http.post('/employee/profile/password', body),
  updateEmployeeSecuritySettings: (body) => http.patch('/employee/profile/security-settings', body),
  getEmployeeSecurity: () => http.get('/employee/profile/security'),

  /* --------------------------------- admin -------------------------------- */
  getAdminOverview: () => http.get('/admin/overview'),
  getAdminUsers: (search = '') => http.get(`/admin/users?${q({ search })}`),
  getAdminEmployees: () => http.get('/admin/employees'),
  getAdminEmployee: (id) => http.get(`/admin/employees/${id}`),
  createEmployee: (body) => http.post('/admin/employees', body),
  approveEmployee: (id) => http.post(`/admin/employees/${id}/approve`),
  rejectEmployee: (id, reason) => http.post(`/admin/employees/${id}/reject`, { reason }),
  // Department / designation master data and assignment.
  getDepartments: () => http.get('/admin/departments'),
  getDesignations: (departmentId) => http.get(`/admin/departments/${departmentId}/designations`),
  assignEmployee: (id, body) => http.put(`/admin/employees/${id}/assignment`, body),
  getAdminAccounts: () => http.get('/admin/accounts'),
  setUserStatus: (id, status) => http.patch(`/admin/users/${id}/status`, { status }),
  setAccountStatus: (id, status) => http.patch(`/admin/accounts/${id}/status`, { status }),
  getFraudAlerts: () => http.get('/admin/fraud-alerts'),
  setFraudStatus: (id, status) => http.patch(`/admin/fraud-alerts/${id}/status`, { status }),
  getAdminKyc: () => http.get('/admin/kyc'),
  getAdminTransactions: (f = {}) => http.get(`/admin/transactions?${q(f)}`),
  getAdminLoans: () => http.get('/admin/loans'),
  getReports: () => http.get('/admin/reports'),
  getAuditLogs: () => http.get('/admin/audit-logs'),
  getSettings: () => http.get('/admin/settings'),
  updateSettings: (patch) => http.patch('/admin/settings', patch),

  /* ---------------------- administrator management ------------------------ */
  getAdministrators: () => http.get('/admin/administrators'),
  getAdministrator: (id) => http.get(`/admin/administrators/${id}`),
  getAdministratorHistory: (id) => http.get(`/admin/administrators/${id}/history`),
  approveAdministrator: (id, permissions) => http.post(`/admin/administrators/${id}/approve`, { permissions }),
  rejectAdministrator: (id, reason) => http.post(`/admin/administrators/${id}/reject`, { reason }),
  blockAdministrator: (id, body) => http.post(`/admin/administrators/${id}/block`, body),
  unblockAdministrator: (id) => http.post(`/admin/administrators/${id}/unblock`),
  getReferralCodes: () => http.get('/admin/referral-codes'),
  createReferralCode: (body) => http.post('/admin/referral-codes', body),
};

export { api };
export default api;
