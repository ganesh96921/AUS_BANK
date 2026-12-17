import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import { brand } from '../theme';

/**
 * The three account types a person can sign in as. This only describes the
 * presentation — the role that actually grants access is always the one the
 * backend reads from the database for the supplied credentials.
 */
export const accountTypes = [
  {
    role: 'CUSTOMER',
    label: 'Customer',
    path: '/login/customer',
    icon: PersonOutlineIcon,
    accent: brand.blue,
    tagline: 'Personal & business banking',
    description: 'Accounts, payments, cards, loans and e-statements.',
    emailLabel: 'Registered email address',
    emailHelper: 'Use the email address linked to your AUS BANK account.',
  },
  {
    role: 'EMPLOYEE',
    label: 'Employee',
    path: '/login/employee',
    icon: BadgeOutlinedIcon,
    accent: brand.green,
    tagline: 'Branch & operations',
    description: 'Customer servicing, approvals, KYC and loan processing.',
    emailLabel: 'Employee email address',
    emailHelper: 'Use your issued AUS BANK staff email address.',
  },
  {
    role: 'ADMIN',
    label: 'Administrator',
    path: '/login/admin',
    icon: AdminPanelSettingsIcon,
    accent: brand.gold,
    tagline: 'Compliance & control',
    description: 'User governance, fraud monitoring, audits and settings.',
    emailLabel: 'Administrator email address',
    emailHelper: 'Restricted to authorised AUS BANK administrators.',
  },
];

export const accountTypeByRole = Object.fromEntries(accountTypes.map((a) => [a.role, a]));

export default accountTypes;
