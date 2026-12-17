import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  InputAdornment,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import PaymentsIcon from '@mui/icons-material/Payments';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import AcUnitIcon from '@mui/icons-material/AcUnit';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import { useSnackbar } from 'notistack';

import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import SectionCard from '../../components/SectionCard';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatDate, formatINR, maskAccount } from '../../utils/format';

const TYPE_LABEL = { SAVINGS: 'Savings', CURRENT: 'Current' };

export default function AccountManagement() {
  const { enqueueSnackbar } = useSnackbar();
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [confirm, setConfirm] = useState({ open: false, account: null });
  const [ledger, setLedger] = useState({ open: false, account: null, rows: [], loading: false });

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getAdminAccounts()
      .then((rows) => active && setAccounts(rows))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(
    () => ({
      total: accounts.length,
      deposits: accounts.reduce((s, a) => s + (a.balance || 0), 0),
      active: accounts.filter((a) => a.status === 'ACTIVE').length,
      frozen: accounts.filter((a) => a.status === 'FROZEN').length,
    }),
    [accounts],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accounts.filter((a) => {
      if (typeFilter !== 'ALL' && a.type !== typeFilter) return false;
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(a.accountNumber).toLowerCase().includes(q) ||
        (a.customerName || '').toLowerCase().includes(q)
      );
    });
  }, [accounts, query, typeFilter, statusFilter]);

  const handleConfirm = async () => {
    const { account } = confirm;
    const nextStatus = account.status === 'ACTIVE' ? 'FROZEN' : 'ACTIVE';
    try {
      const updated = await api.setAccountStatus(account.id, nextStatus);
      setAccounts((prev) => prev.map((a) => (a.id === account.id ? { ...a, ...updated } : a)));
      enqueueSnackbar(
        `Account ${maskAccount(account.accountNumber)} ${nextStatus === 'FROZEN' ? 'frozen' : 'unfrozen'}.`,
        { variant: 'success' },
      );
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not update the account.', { variant: 'error' });
    } finally {
      setConfirm({ open: false, account: null });
    }
  };

  const openLedger = async (account) => {
    setLedger({ open: true, account, rows: [], loading: true });
    try {
      const txns = await api.getAdminTransactions();
      const rows = txns.filter((t) => t.accountId === account.id).slice(0, 10);
      setLedger({ open: true, account, rows, loading: false });
    } catch {
      setLedger({ open: true, account, rows: [], loading: false });
    }
  };

  const columns = [
    {
      field: 'accountNumber',
      header: 'Account',
      minWidth: 220,
      render: (row) => (
        <Box>
          <Typography variant="body2" fontWeight={600}>{TYPE_LABEL[row.type] || row.type} Account</Typography>
          <Typography variant="caption" color="text.secondary">A/C {maskAccount(row.accountNumber)}</Typography>
        </Box>
      ),
    },
    { field: 'customerName', header: 'Customer', minWidth: 170 },
    { field: 'branch', header: 'Branch', minWidth: 170 },
    { field: 'ifsc', header: 'IFSC', minWidth: 120 },
    {
      field: 'balance',
      header: 'Balance',
      align: 'right',
      minWidth: 130,
      render: (row) => <Typography variant="body2" fontWeight={700}>{formatINR(row.balance, { decimals: 0 })}</Typography>,
    },
    {
      field: 'availableBalance',
      header: 'Available',
      align: 'right',
      minWidth: 130,
      render: (row) => <Typography variant="body2" color="text.secondary">{formatINR(row.availableBalance, { decimals: 0 })}</Typography>,
    },
    { field: 'status', header: 'Status', align: 'center', render: (row) => <StatusChip status={row.status} /> },
    {
      field: 'actions',
      header: 'Actions',
      align: 'right',
      minWidth: 220,
      render: (row) => (
        <Stack direction="row" spacing={1} justifyContent="flex-end">
          <Button size="small" startIcon={<ReceiptLongIcon />} onClick={() => openLedger(row)}>
            View ledger
          </Button>
          {row.status === 'ACTIVE' ? (
            <Button size="small" color="error" startIcon={<AcUnitIcon />} onClick={() => setConfirm({ open: true, account: row })}>
              Freeze
            </Button>
          ) : (
            <Button size="small" color="success" startIcon={<CheckCircleIcon />} onClick={() => setConfirm({ open: true, account: row })}>
              Unfreeze
            </Button>
          )}
        </Stack>
      ),
    },
  ];

  const ledgerColumns = [
    { field: 'date', header: 'Date', minWidth: 130, render: (row) => formatDate(row.date) },
    { field: 'description', header: 'Description', minWidth: 200 },
    {
      field: 'type',
      header: 'Type',
      align: 'center',
      render: (row) => (
        <Chip size="small" label={row.type} color={row.type === 'Credit' ? 'success' : 'default'} variant={row.type === 'Credit' ? 'filled' : 'outlined'} />
      ),
    },
    {
      field: 'amount',
      header: 'Amount',
      align: 'right',
      minWidth: 120,
      render: (row) => (
        <Typography variant="body2" color={row.type === 'Credit' ? 'success.main' : 'text.primary'} fontWeight={600}>
          {row.type === 'Credit' ? '+' : '−'} {formatINR(row.amount, { decimals: 0 })}
        </Typography>
      ),
    },
    {
      field: 'balanceAfter',
      header: 'Balance',
      align: 'right',
      minWidth: 120,
      render: (row) => formatINR(row.balanceAfter, { decimals: 0 }),
    },
  ];

  return (
    <Box className="aus-fade-in">
      <PageHeader title="Account Management" subtitle="All bank accounts and their status" />

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Total accounts" value={stats.total} icon={AccountBalanceWalletIcon} accent={brand.blue} footer="savings & current" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Total deposits" value={formatINR(stats.deposits, { compact: true })} icon={PaymentsIcon} accent={brand.green} footer="customer balances" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Active accounts" value={stats.active} icon={CheckCircleIcon} accent={brand.gold} footer="in good standing" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Frozen accounts" value={stats.frozen} icon={AcUnitIcon} accent={brand.red} footer="temporarily blocked" loading={loading} />
        </Grid>

        <Grid item xs={12}>
          <SectionCard title="All accounts" subtitle={`${filtered.length} of ${accounts.length} shown`} contentSx={{ pt: 2 }}>
            <Grid container spacing={2} sx={{ mb: 2 }}>
              <Grid item xs={12} sm={6}>
                <TextField
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search account number or customer"
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon fontSize="small" />
                      </InputAdornment>
                    ),
                  }}
                />
              </Grid>
              <Grid item xs={12} sm={3}>
                <Select fullWidth value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                  <MenuItem value="ALL">All types</MenuItem>
                  <MenuItem value="SAVINGS">Savings</MenuItem>
                  <MenuItem value="CURRENT">Current</MenuItem>
                </Select>
              </Grid>
              <Grid item xs={12} sm={3}>
                <Select fullWidth value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <MenuItem value="ALL">All statuses</MenuItem>
                  <MenuItem value="ACTIVE">Active</MenuItem>
                  <MenuItem value="FROZEN">Frozen</MenuItem>
                </Select>
              </Grid>
            </Grid>
            <DataTable columns={columns} rows={filtered} loading={loading} emptyMessage="No accounts match your filters." />
          </SectionCard>
        </Grid>
      </Grid>

      {/* Confirm freeze / unfreeze */}
      <Dialog open={confirm.open} onClose={() => setConfirm({ open: false, account: null })} maxWidth="xs" fullWidth>
        <DialogTitle>{confirm.account?.status === 'ACTIVE' ? 'Freeze account?' : 'Unfreeze account?'}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            {confirm.account?.status === 'ACTIVE'
              ? `This will block all debits and credits on A/C ${maskAccount(confirm.account?.accountNumber)}.`
              : `This will restore normal operations on A/C ${maskAccount(confirm.account?.accountNumber)}.`}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm({ open: false, account: null })}>Cancel</Button>
          <Button variant="contained" color={confirm.account?.status === 'ACTIVE' ? 'error' : 'primary'} onClick={handleConfirm}>
            {confirm.account?.status === 'ACTIVE' ? 'Freeze' : 'Unfreeze'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Ledger dialog */}
      <Dialog open={ledger.open} onClose={() => setLedger({ open: false, account: null, rows: [], loading: false })} maxWidth="md" fullWidth>
        <DialogTitle>
          Ledger · A/C {maskAccount(ledger.account?.accountNumber)}
          {ledger.account?.customerName ? ` — ${ledger.account.customerName}` : ''}
        </DialogTitle>
        <DialogContent dividers>
          <DataTable
            columns={ledgerColumns}
            rows={ledger.rows}
            loading={ledger.loading}
            pageable={false}
            emptyMessage="No transactions found for this account."
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLedger({ open: false, account: null, rows: [], loading: false })}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
