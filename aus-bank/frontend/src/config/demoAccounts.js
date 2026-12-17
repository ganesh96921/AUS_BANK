/**
 * Sample credentials provisioned by the backend seeder (DataSeeder) for local
 * QA. These are demo logins only — real sign-in still verifies the credentials
 * against the database and emails a one-time code to the registered address.
 */
export const demoAccounts = [
  {
    role: 'CUSTOMER',
    name: 'Rahul Sharma',
    email: 'rahul.sharma@example.com',
    password: 'Customer@123',
  },
  {
    role: 'CUSTOMER',
    name: 'Ananya Iyer',
    email: 'ananya.iyer@example.com',
    password: 'Customer@123',
  },
  {
    role: 'EMPLOYEE',
    name: 'Priya Nair',
    email: 'priya.nair@ausbank.in',
    password: 'Employee@123',
  },
  {
    role: 'ADMIN',
    name: 'Arun Verma',
    email: 'arun.verma@ausbank.in',
    password: 'Admin@123',
  },
];

/** Demo logins for a single account type, e.g. only the employee sample. */
export const demoAccountsForRole = (role) => demoAccounts.filter((account) => account.role === role);

export default demoAccounts;
