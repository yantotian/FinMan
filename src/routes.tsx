import type { ReactNode } from 'react';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import InvestmentsPage from './pages/InvestmentsPage';
import BankAccountsPage from './pages/BankAccountsPage';
import TimeDepositsPage from './pages/TimeDepositsPage';
import PropertiesPage from './pages/PropertiesPage';
import DebtPage from './pages/DebtPage';
import InsurancePage from './pages/InsurancePage';
import SettingsPage from './pages/SettingsPage';
import UserManagementPage from './pages/UserManagementPage';

export interface RouteConfig {
  name: string;
  path: string;
  element: ReactNode;
  visible?: boolean;
  /** Accessible without login. Routes without this flag require authentication. */
  public?: boolean;
  /** Requires the authenticated profile to have the admin role. */
  adminOnly?: boolean;
}

export const routes: RouteConfig[] = [
  {
    name: 'Sign in',
    path: '/login',
    element: <LoginPage />,
    public: true,
  },
  {
    name: 'Dashboard',
    path: '/',
    element: <DashboardPage />,
  },
  {
    name: 'Investments',
    path: '/investments',
    element: <InvestmentsPage />,
  },
  {
    name: 'Bank Accounts',
    path: '/bank-accounts',
    element: <BankAccountsPage />,
  },
  {
    name: 'Time Deposits',
    path: '/time-deposits',
    element: <TimeDepositsPage />,
  },
  {
    name: 'Properties',
    path: '/properties',
    element: <PropertiesPage />,
  },
  {
    name: 'Debts',
    path: '/debts',
    element: <DebtPage />,
  },
  {
    name: 'Insurance',
    path: '/insurance',
    element: <InsurancePage />,
  },
  {
    name: 'Settings',
    path: '/settings',
    element: <SettingsPage />,
  },
  {
    name: 'User Management',
    path: '/users',
    element: <UserManagementPage />,
    adminOnly: true,
  },
];
