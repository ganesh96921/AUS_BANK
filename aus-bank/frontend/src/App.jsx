import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { adminNav, customerNav, employeeNav, roleHome } from './config/navigation';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/AppLayout';
import NotFound from './pages/NotFound';

// Auth
import AccountSelect from './pages/auth/AccountSelect';
import RoleLogin from './pages/auth/RoleLogin';
import Register from './pages/auth/Register';
import VerifyOTP from './pages/auth/VerifyOTP';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import LoginSuccess from './pages/auth/LoginSuccess';

// Customer
import Dashboard from './pages/customer/Dashboard';
import Accounts from './pages/customer/Accounts';
import Transactions from './pages/customer/Transactions';
import Transfer from './pages/customer/Transfer';
import CustomerTransferHistory from './pages/customer/TransferHistory';
import Beneficiaries from './pages/customer/Beneficiaries';
import Loans from './pages/customer/Loans';
import Statements from './pages/customer/Statements';
import Kyc from './pages/customer/Kyc';
import Notifications from './pages/customer/Notifications';
import Profile from './pages/customer/Profile';

// Employee
import EmployeeDashboard from './pages/employee/EmployeeDashboard';
import Customers from './pages/employee/Customers';
import EmployeeAccounts from './pages/employee/Accounts';
import EmployeeTransfer from './pages/employee/Transfer';
import EmployeeTransferHistory from './pages/employee/TransferHistory';
import Approvals from './pages/employee/Approvals';
import LoanApplications from './pages/employee/LoanApplications';
import KycReview from './pages/employee/KycReview';
import EmployeeReports from './pages/employee/Reports';
import EmployeeProfile from './pages/employee/Profile';

// Admin
import AdminDashboard from './pages/admin/AdminDashboard';
import UserManagement from './pages/admin/UserManagement';
import EmployeeManagement from './pages/admin/EmployeeManagement';
import AdministratorManagement from './pages/admin/AdministratorManagement';
import AccountManagement from './pages/admin/AccountManagement';
import FraudMonitoring from './pages/admin/FraudMonitoring';
import KycAml from './pages/admin/KycAml';
import TransactionMonitoring from './pages/admin/TransactionMonitoring';
import LoanApprovals from './pages/admin/LoanApprovals';
import AdminReports from './pages/admin/Reports';
import AuditLogs from './pages/admin/AuditLogs';
import SystemSettings from './pages/admin/SystemSettings';

/** Sends an authenticated user to the home of their workspace. */
function RootRedirect() {
  const { isAuthenticated, role } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={roleHome[role] || '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />

      {/* Public authentication routes */}
      <Route path="/login" element={<AccountSelect />} />
      <Route path="/login/customer" element={<RoleLogin accountType="CUSTOMER" />} />
      <Route path="/login/employee" element={<RoleLogin accountType="EMPLOYEE" />} />
      <Route path="/login/admin" element={<RoleLogin accountType="ADMIN" />} />
      <Route path="/register" element={<Register />} />
      <Route path="/verify-otp" element={<VerifyOTP />} />
      <Route path="/login-success" element={<LoginSuccess />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      {/* Customer Banking Portal */}
      <Route element={<ProtectedRoute roles={['CUSTOMER']} />}>
        <Route path="/app" element={<AppLayout nav={customerNav} workspace="CUSTOMER" />}>
          <Route index element={<Navigate to="/app/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="accounts" element={<Accounts />} />
          <Route path="transactions" element={<Transactions />} />
          <Route path="transfer" element={<Transfer />} />
          <Route path="transfer-history" element={<CustomerTransferHistory />} />
          <Route path="beneficiaries" element={<Beneficiaries />} />
          <Route path="loans" element={<Loans />} />
          <Route path="statements" element={<Statements />} />
          <Route path="kyc" element={<Kyc />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>

      {/* Employee Banking Dashboard */}
      <Route element={<ProtectedRoute roles={['EMPLOYEE']} />}>
        <Route path="/employee" element={<AppLayout nav={employeeNav} workspace="EMPLOYEE" />}>
          <Route index element={<Navigate to="/employee/dashboard" replace />} />
          <Route path="dashboard" element={<EmployeeDashboard />} />
          <Route path="customers" element={<Customers />} />
          <Route path="accounts" element={<EmployeeAccounts />} />
          <Route path="transfer" element={<EmployeeTransfer />} />
          <Route path="transfer-history" element={<EmployeeTransferHistory />} />
          <Route path="approvals" element={<Approvals />} />
          <Route path="loans" element={<LoanApplications />} />
          <Route path="kyc" element={<KycReview />} />
          <Route path="reports" element={<EmployeeReports />} />
          <Route path="profile" element={<EmployeeProfile />} />
        </Route>
      </Route>

      {/* Admin & Compliance Console */}
      <Route element={<ProtectedRoute roles={['ADMIN']} />}>
        <Route path="/admin" element={<AppLayout nav={adminNav} workspace="ADMIN" />}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="users" element={<UserManagement />} />
          <Route path="employees" element={<EmployeeManagement />} />
          <Route path="administrators" element={<AdministratorManagement />} />
          <Route path="accounts" element={<AccountManagement />} />
          <Route path="fraud" element={<FraudMonitoring />} />
          <Route path="kyc" element={<KycAml />} />
          <Route path="transactions" element={<TransactionMonitoring />} />
          <Route path="loans" element={<LoanApprovals />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="audit-logs" element={<AuditLogs />} />
          <Route path="settings" element={<SystemSettings />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
