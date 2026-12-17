import DashboardIcon from '@mui/icons-material/DashboardOutlined';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import SwapHorizIcon from '@mui/icons-material/SwapHorizOutlined';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLongOutlined';
import PeopleAltIcon from '@mui/icons-material/PeopleAltOutlined';
import SavingsIcon from '@mui/icons-material/SavingsOutlined';
import DescriptionIcon from '@mui/icons-material/DescriptionOutlined';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUserOutlined';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActiveOutlined';
import PersonIcon from '@mui/icons-material/PersonOutlineOutlined';
import FactCheckIcon from '@mui/icons-material/FactCheckOutlined';
import AssignmentTurnedInIcon from '@mui/icons-material/AssignmentTurnedInOutlined';
import GroupsIcon from '@mui/icons-material/GroupsOutlined';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import GppMaybeIcon from '@mui/icons-material/GppMaybeOutlined';
import GavelIcon from '@mui/icons-material/GavelOutlined';
import BarChartIcon from '@mui/icons-material/BarChartOutlined';
import SettingsSuggestIcon from '@mui/icons-material/SettingsSuggestOutlined';
import InsightsIcon from '@mui/icons-material/InsightsOutlined';

/** Sidebar navigation for the three workspaces. */
export const customerNav = [
  { label: 'Dashboard', path: '/app/dashboard', icon: DashboardIcon },
  { label: 'My Accounts', path: '/app/accounts', icon: AccountBalanceWalletIcon },
  { label: 'Transactions', path: '/app/transactions', icon: ReceiptLongIcon },
  { label: 'Send Money', path: '/app/transfer', icon: SwapHorizIcon },
  { label: 'Transfer History', path: '/app/transfer-history', icon: ReceiptLongIcon },
  { label: 'Beneficiaries', path: '/app/beneficiaries', icon: PeopleAltIcon },
  { label: 'Loans', path: '/app/loans', icon: SavingsIcon },
  { label: 'Statements', path: '/app/statements', icon: DescriptionIcon },
  { label: 'KYC', path: '/app/kyc', icon: VerifiedUserIcon },
  { label: 'Notifications', path: '/app/notifications', icon: NotificationsActiveIcon },
  { label: 'Profile', path: '/app/profile', icon: PersonIcon },
];

export const employeeNav = [
  { label: 'Dashboard', path: '/employee/dashboard', icon: DashboardIcon },
  { label: 'Customer Management', path: '/employee/customers', icon: GroupsIcon },
  { label: 'Account Management', path: '/employee/accounts', icon: AccountBalanceWalletIcon },
  { label: 'Send Money', path: '/employee/transfer', icon: SwapHorizIcon },
  { label: 'Transfer History', path: '/employee/transfer-history', icon: ReceiptLongIcon },
  { label: 'Transaction Approval', path: '/employee/approvals', icon: FactCheckIcon },
  { label: 'Loan Applications', path: '/employee/loans', icon: SavingsIcon },
  { label: 'KYC Verification', path: '/employee/kyc', icon: VerifiedUserIcon },
  { label: 'Reports', path: '/employee/reports', icon: BarChartIcon },
  { label: 'My Profile', path: '/employee/profile', icon: PersonIcon },
];

/**
 * Admin console navigation. Each item carries a `permission` module key; the
 * sidebar hides modules a Sub Administrator has not been granted. Items marked
 * `superOnly` are reserved for the Main (SUPER) Administrator.
 */
export const adminNav = [
  { label: 'Overview', path: '/admin/dashboard', icon: InsightsIcon, permission: 'dashboard' },
  { label: 'User Management', path: '/admin/users', icon: GroupsIcon, permission: 'users' },
  { label: 'Employee Management', path: '/admin/employees', icon: PeopleAltIcon, permission: 'employees' },
  { label: 'Administrator Management', path: '/admin/administrators', icon: AdminPanelSettingsIcon, permission: 'administrators', superOnly: true },
  { label: 'Account Management', path: '/admin/accounts', icon: AccountBalanceWalletIcon, permission: 'accounts' },
  { label: 'Fraud Monitoring', path: '/admin/fraud', icon: GppMaybeIcon, permission: 'fraud' },
  { label: 'KYC / AML', path: '/admin/kyc', icon: GavelIcon, permission: 'kyc' },
  { label: 'Transaction Monitoring', path: '/admin/transactions', icon: ReceiptLongIcon, permission: 'transactions' },
  { label: 'Loan Approvals', path: '/admin/loans', icon: AssignmentTurnedInIcon, permission: 'loans' },
  { label: 'Reports & Analytics', path: '/admin/reports', icon: BarChartIcon, permission: 'reports' },
  { label: 'Audit Logs', path: '/admin/audit-logs', icon: DescriptionIcon, permission: 'audit-logs' },
  { label: 'System Settings', path: '/admin/settings', icon: SettingsSuggestIcon, permission: 'settings' },
];

/** The assignable module permissions, shown in the Sub Administrator approval dialog. */
export const adminPermissionOptions = adminNav
  .filter((item) => item.permission && item.permission !== 'administrators')
  .map((item) => ({ value: item.permission, label: item.label }));

export const navByRole = {
  CUSTOMER: customerNav,
  EMPLOYEE: employeeNav,
  ADMIN: adminNav,
};

export const workspaceMeta = {
  CUSTOMER: { title: 'Customer Banking Portal', short: 'Customer' },
  EMPLOYEE: { title: 'Employee Banking Dashboard', short: 'Employee' },
  ADMIN: { title: 'Admin & Compliance Console', short: 'Administrator' },
};

export const roleHome = {
  CUSTOMER: '/app/dashboard',
  EMPLOYEE: '/employee/dashboard',
  ADMIN: '/admin/dashboard',
};
