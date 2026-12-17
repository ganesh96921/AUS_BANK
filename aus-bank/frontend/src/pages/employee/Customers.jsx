import { useEffect, useMemo, useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Divider,
  Drawer,
  Grid,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import DownloadIcon from '@mui/icons-material/Download';
import PeopleAltIcon from '@mui/icons-material/PeopleAlt';
import HowToRegIcon from '@mui/icons-material/HowToReg';
import BlockIcon from '@mui/icons-material/Block';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import { useSnackbar } from 'notistack';

import PageHeader from '../../components/PageHeader';
import SectionCard from '../../components/SectionCard';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatINR, formatDate, initials, timeAgo } from '../../utils/format';

const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

export default function Customers() {
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [kyc, setKyc] = useState('ALL');
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getCustomers()
      .then((res) => {
        if (active) setCustomers(res);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      const matchesSearch =
        !q ||
        [c.fullName, c.email, c.mobile, c.customerId].some((v) =>
          String(v || '').toLowerCase().includes(q),
        );
      const matchesStatus = status === 'ALL' || c.status === status;
      const matchesKyc = kyc === 'ALL' || c.kycStatus === kyc;
      return matchesSearch && matchesStatus && matchesKyc;
    });
  }, [customers, search, status, kyc]);

  const totals = useMemo(() => {
    const active = customers.filter((c) => c.status === 'ACTIVE').length;
    const suspended = customers.filter((c) => c.status === 'SUSPENDED').length;
    const deposits = customers.reduce((s, c) => s + (c.totalBalance || 0), 0);
    return { active, suspended, deposits };
  }, [customers]);

  const handleExport = () => {
    const header = ['Customer ID', 'Name', 'Email', 'Mobile', 'Accounts', 'Total Balance', 'KYC', 'Status', 'Last Login'];
    const lines = [header.join(',')];
    filtered.forEach((c) => {
      lines.push(
        [c.customerId, c.fullName, c.email, c.mobile, c.accountCount, c.totalBalance, c.kycStatus, c.status, c.lastLogin]
          .map(escapeCsv)
          .join(','),
      );
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'customers.csv';
    link.click();
    URL.revokeObjectURL(url);
    enqueueSnackbar(`Exported ${filtered.length} customers`, { variant: 'success' });
  };

  const columns = [
    {
      field: 'fullName',
      header: 'Customer',
      minWidth: 240,
      render: (row) => (
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Avatar sx={{ bgcolor: row.avatarColor || brand.blue, width: 36, height: 36, fontSize: 14 }}>
            {initials(row.fullName)}
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" fontWeight={700}>
              {row.fullName}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {row.email}
            </Typography>
          </Box>
        </Stack>
      ),
    },
    { field: 'customerId', header: 'Customer ID', minWidth: 140 },
    { field: 'mobile', header: 'Mobile', minWidth: 140 },
    { field: 'accountCount', header: 'Accounts', align: 'center', minWidth: 100 },
    {
      field: 'totalBalance',
      header: 'Total balance',
      align: 'right',
      minWidth: 150,
      render: (row) => (
        <Typography variant="body2" fontWeight={700}>
          {formatINR(row.totalBalance || 0)}
        </Typography>
      ),
    },
    {
      field: 'kycStatus',
      header: 'KYC',
      align: 'center',
      render: (row) => <StatusChip status={row.kycStatus} />,
    },
    {
      field: 'status',
      header: 'Status',
      align: 'center',
      render: (row) => <StatusChip status={row.status} />,
    },
    {
      field: 'lastLogin',
      header: 'Last login',
      minWidth: 130,
      render: (row) => timeAgo(row.lastLogin),
    },
  ];

  return (
    <Box className="aus-fade-in">
      <PageHeader
        title="Customer Management"
        subtitle="Onboarded customers and their portfolios"
        action={
          <Button variant="outlined" startIcon={<DownloadIcon />} onClick={handleExport} disabled={loading}>
            Export list
          </Button>
        }
      />

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Total customers" value={customers.length} icon={PeopleAltIcon} accent={brand.blue} footer="onboarded" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Active" value={totals.active} icon={HowToRegIcon} accent={brand.green} footer="in good standing" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Suspended" value={totals.suspended} icon={BlockIcon} accent={brand.red} footer="restricted access" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Total deposit value"
            value={formatINR(totals.deposits, { decimals: 0 })}
            icon={AccountBalanceIcon}
            accent={brand.gold}
            footer="across portfolios"
            loading={loading}
          />
        </Grid>

        <Grid item xs={12}>
          <SectionCard title="Filters" subtitle="Search and refine the customer list" sx={{ height: 'auto' }}>
            <Grid container spacing={2}>
              <Grid item xs={12} md={6}>
                <TextField
                  label="Search"
                  placeholder="Search by name, email, mobile or customer ID"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField select label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
                  <MenuItem value="ALL">All</MenuItem>
                  <MenuItem value="ACTIVE">Active</MenuItem>
                  <MenuItem value="SUSPENDED">Suspended</MenuItem>
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField select label="KYC" value={kyc} onChange={(e) => setKyc(e.target.value)}>
                  <MenuItem value="ALL">All</MenuItem>
                  <MenuItem value="VERIFIED">Verified</MenuItem>
                  <MenuItem value="PENDING">Pending</MenuItem>
                  <MenuItem value="REJECTED">Rejected</MenuItem>
                </TextField>
              </Grid>
            </Grid>
          </SectionCard>
        </Grid>

        <Grid item xs={12}>
          <SectionCard title="Customers" subtitle={`${filtered.length} record${filtered.length === 1 ? '' : 's'}`} noPadding>
            <DataTable
              columns={columns}
              rows={filtered}
              loading={loading}
              emptyMessage="No customers match your filters."
              onRowClick={(row) => setSelected(row)}
            />
          </SectionCard>
        </Grid>
      </Grid>

      <Drawer anchor="right" open={Boolean(selected)} onClose={() => setSelected(null)}>
        {selected && (
          <Box sx={{ width: { xs: '100vw', sm: 400 }, p: 3 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography variant="subtitle1" fontWeight={700}>
                Customer details
              </Typography>
              <IconButton size="small" onClick={() => setSelected(null)}>
                <CloseIcon fontSize="small" />
              </IconButton>
            </Stack>
            <Divider sx={{ my: 2 }} />

            <Stack direction="row" spacing={2} alignItems="center">
              <Avatar sx={{ bgcolor: selected.avatarColor || brand.blue, width: 56, height: 56, fontSize: 20 }}>
                {initials(selected.fullName)}
              </Avatar>
              <Box>
                <Typography variant="h6" fontWeight={800}>
                  {selected.fullName}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {selected.customerId}
                </Typography>
              </Box>
            </Stack>

            <Stack spacing={1.5} sx={{ mt: 3 }}>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2" color="text.secondary">Email</Typography>
                <Typography variant="body2" fontWeight={600}>{selected.email}</Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2" color="text.secondary">Mobile</Typography>
                <Typography variant="body2" fontWeight={600}>{selected.mobile}</Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Typography variant="body2" color="text.secondary">Status</Typography>
                <StatusChip status={selected.status} />
              </Stack>
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Typography variant="body2" color="text.secondary">KYC</Typography>
                <StatusChip status={selected.kycStatus} />
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2" color="text.secondary">Joined</Typography>
                <Typography variant="body2" fontWeight={600}>{formatDate(selected.createdAt)}</Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2" color="text.secondary">Accounts</Typography>
                <Typography variant="body2" fontWeight={600}>{selected.accountCount}</Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2" color="text.secondary">Total balance</Typography>
                <Typography variant="body2" fontWeight={700}>{formatINR(selected.totalBalance || 0)}</Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2" color="text.secondary">Last login</Typography>
                <Typography variant="body2" fontWeight={600}>{timeAgo(selected.lastLogin)}</Typography>
              </Stack>
            </Stack>

            <Button
              fullWidth
              variant="contained"
              sx={{ mt: 3 }}
              onClick={() => setSelected(null)}
            >
              View accounts
            </Button>
          </Box>
        )}
      </Drawer>
    </Box>
  );
}
