﻿import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import LockIcon from '@mui/icons-material/Lock';

import PageHeader from '../../components/PageHeader';
import SectionCard from '../../components/SectionCard';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import AccountNumber from '../../components/AccountNumber';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatINR, formatDate, maskAccount } from '../../utils/format';

const accountLabel = (type) => (type === 'SAVINGS' ? 'Savings Account' : 'Current Account');

export default function Accounts() {
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [ledgerAccount, setLedgerAccount] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([api.getAdminAccounts(), api.getAdminTransactions()])
      .then(([acc, txn]) => {
        if (!active) return;
        setAccounts(acc);
        setTransactions(txn);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((a) => {
      const matchesSearch =
        !q || a.accountNumber.toLowerCase().includes(q) || a.customerName.toLowerCase().includes(q);
      const matchesType = type === 'ALL' || a.type === type;
      const matchesStatus = status === 'ALL' || a.status === status;
      return matchesSearch && matchesType && matchesStatus;
    });
  }, [accounts, search, type, status]);

  const totals = useMemo(() => {
    const deposits = accounts.reduce((s, a) => s + (a.balance || 0), 0);
    const active = accounts.filter((a) => a.status === 'ACTIVE').length;
    const blocked = accounts.filter((a) => a.status !== 'ACTIVE').length;
    return { deposits, active, blocked };
  }, [accounts]);

  const ledgerRows = useMemo(() => {
    if (!ledgerAccount) return [];
    return transactions.filter((t) => t.accountId === ledgerAccount.id).slice(0, 10);
  }, [transactions, ledgerAccount]);

  const columns = [
    {
      field: 'accountNumber',
      header: 'Account',
      minWidth: 220,
      render: (row) => (
        <Box>
          <Typography variant="body2" fontWeight={700}>
            {accountLabel(row.type)}
          </Typography>
          <AccountNumber value={row.accountNumber} variant="caption" sx={{ color: 'text.secondary' }} />
        </Box>
      ),
    },
    { field: 'customerName', header: 'Customer', minWidth: 180 },
    { field: 'branch', header: 'Branch', minWidth: 170 },
    { field: 'ifsc', header: 'IFSC', minWidth: 130 },
    {
      field: 'type',
      header: 'Type',
      minWidth: 110,
      render: (row) => (
        <Chip
          size="small"
          label={row.type === 'SAVINGS' ? 'Savings' : 'Current'}
          variant="outlined"
        />
      ),
    },
    {
      field: 'balance',
      header: 'Balance',
      align: 'right',
      minWidth: 140,
      render: (row) => (
        <Typography variant="body2" fontWeight={700}>
          {formatINR(row.balance)}
        </Typography>
      ),
    },
    {
      field: 'availableBalance',
      header: 'Available',
      align: 'right',
      minWidth: 140,
      render: (row) => (
        <Typography variant="body2" color="text.secondary">
          {formatINR(row.availableBalance)}
        </Typography>
      ),
    },
    {
      field: 'status',
      header: 'Status',
      align: 'center',
      render: (row) => <StatusChip status={row.status} />,
    },
    {
      field: 'actions',
      header: 'Actions',
      align: 'right',
      minWidth: 140,
      render: (row) => (
        <Button size="small" variant="outlined" onClick={() => setLedgerAccount(row)}>
          View ledger
        </Button>
      ),
    },
  ];

  const ledgerColumns = [
    { field: 'date', header: 'Date', minWidth: 150, render: (row) => formatDate(row.date) },
    { field: 'description', header: 'Description', minWidth: 240 },
    { field: 'type', header: 'Type', minWidth: 100 },
    {
      field: 'amount',
      header: 'Amount',
      align: 'right',
      minWidth: 130,
      render: (row) => (
        <Typography
          variant="body2"
          fontWeight={700}
          color={row.type === 'Credit' ? 'success.main' : 'text.primary'}
        >
          {row.type === 'Credit' ? '+' : '−'} {formatINR(row.amount)}
        </Typography>
      ),
    },
    {
      field: 'balanceAfter',
      header: 'Balance',
      align: 'right',
      minWidth: 140,
      render: (row) => formatINR(row.balanceAfter),
    },
  ];

  return (
    <Box className="aus-fade-in">
      <PageHeader title="Account Management" subtitle="All customer accounts across branches" />

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Total accounts" value={accounts.length} icon={AccountBalanceWalletIcon} accent={brand.blue} footer="across branches" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Total deposits"
            value={formatINR(totals.deposits, { decimals: 0 })}
            icon={AccountBalanceIcon}
            accent={brand.navy}
            footer="aggregate balance"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Active accounts" value={totals.active} icon={CheckCircleIcon} accent={brand.green} footer="operational" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Frozen / Suspended" value={totals.blocked} icon={LockIcon} accent={brand.red} footer="restricted" loading={loading} />
        </Grid>

        <Grid item xs={12}>
          <SectionCard title="Filters" subtitle="Search accounts by number, customer or attributes" sx={{ height: 'auto' }}>
            <Grid container spacing={2}>
              <Grid item xs={12} md={6}>
                <TextField
                  label="Search"
                  placeholder="Search by account number or customer name"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField select label="Type" value={type} onChange={(e) => setType(e.target.value)}>
                  <MenuItem value="ALL">All</MenuItem>
                  <MenuItem value="SAVINGS">Savings</MenuItem>
                  <MenuItem value="CURRENT">Current</MenuItem>
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField select label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
                  <MenuItem value="ALL">All</MenuItem>
                  <MenuItem value="ACTIVE">Active</MenuItem>
                  <MenuItem value="FROZEN">Frozen</MenuItem>
                </TextField>
              </Grid>
            </Grid>
          </SectionCard>
        </Grid>

        <Grid item xs={12}>
          <SectionCard title="Accounts" subtitle={`${filtered.length} record${filtered.length === 1 ? '' : 's'}`} noPadding>
            <DataTable
              columns={columns}
              rows={filtered}
              loading={loading}
              emptyMessage="No accounts match your filters."
              maxHeight={560}
            />
          </SectionCard>
        </Grid>
      </Grid>

      <Dialog open={Boolean(ledgerAccount)} onClose={() => setLedgerAccount(null)} fullWidth maxWidth="md">
        <DialogTitle sx={{ fontWeight: 700 }}>
          Ledger — {ledgerAccount?.customerName}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {ledgerAccount && `${accountLabel(ledgerAccount.type)} · ${maskAccount(ledgerAccount.accountNumber)}`}
          </Typography>
          <DataTable
            columns={ledgerColumns}
            rows={ledgerRows}
            pageable={false}
            emptyMessage="No recent transactions for this account."
          />
        </DialogContent>
      </Dialog>
    </Box>
  );
}
