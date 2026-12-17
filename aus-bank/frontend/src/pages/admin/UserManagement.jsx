import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Drawer,
  Grid,
  IconButton,
  InputAdornment,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import VisibilityIcon from '@mui/icons-material/Visibility';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CloseIcon from '@mui/icons-material/Close';
import GroupsIcon from '@mui/icons-material/Groups';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import { useSnackbar } from 'notistack';

import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import SectionCard from '../../components/SectionCard';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatDate, formatDateTime, initials, timeAgo } from '../../utils/format';

function DetailRow({ label, value }) {
  const isPlain = typeof value === 'string' || typeof value === 'number';
  return (
    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      {isPlain ? <Typography variant="body2" fontWeight={600}>{value}</Typography> : value}
    </Stack>
  );
}

export default function UserManagement() {
  const { enqueueSnackbar } = useSnackbar();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [confirm, setConfirm] = useState({ open: false, user: null });
  const [detail, setDetail] = useState({ open: false, user: null });

  // Debounce the search box before hitting the API.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 350);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getAdminUsers(search)
      .then((rows) => active && setUsers(rows))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [search]);

  const filtered = useMemo(
    () => (statusFilter === 'ALL' ? users : users.filter((u) => u.status === statusFilter)),
    [users, statusFilter],
  );

  const stats = useMemo(
    () => ({
      total: users.length,
      active: users.filter((u) => u.status === 'ACTIVE').length,
      suspended: users.filter((u) => u.status === 'SUSPENDED').length,
      pendingKyc: users.filter((u) => u.kycStatus === 'PENDING').length,
    }),
    [users],
  );

  const handleConfirm = async () => {
    const { user } = confirm;
    const nextStatus = user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      const updated = await api.setUserStatus(user.id, nextStatus);
      setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, ...updated } : u)));
      enqueueSnackbar(
        `${user.fullName} ${nextStatus === 'SUSPENDED' ? 'suspended' : 'reactivated'}.`,
        { variant: 'success' },
      );
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not update the user.', { variant: 'error' });
    } finally {
      setConfirm({ open: false, user: null });
    }
  };

  const handleExport = () => {
    const header = ['Customer ID', 'Name', 'Email', 'Mobile', 'Role', 'Status', 'KYC', 'Accounts', 'Joined'];
    const lines = users.map((u) =>
      [u.customerId, u.fullName, u.email, u.mobile, u.role, u.status, u.kycStatus, u.accountCount, formatDate(u.createdAt)]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(','),
    );
    const csv = [header.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aus-bank-users-${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    enqueueSnackbar(`Exported ${users.length} users to CSV.`, { variant: 'success' });
  };

  const columns = [
    {
      field: 'user',
      header: 'User',
      minWidth: 260,
      render: (row) => (
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Avatar sx={{ bgcolor: row.avatarColor || brand.blue, width: 36, height: 36, fontSize: 14 }}>
            {initials(row.fullName)}
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" fontWeight={600}>{row.fullName}</Typography>
            <Typography variant="caption" color="text.secondary">{row.email}</Typography>
          </Box>
        </Stack>
      ),
    },
    { field: 'customerId', header: 'Customer ID', minWidth: 140 },
    { field: 'mobile', header: 'Mobile', minWidth: 130 },
    { field: 'accountCount', header: 'Accounts', align: 'center', width: 100 },
    { field: 'kycStatus', header: 'KYC', align: 'center', render: (row) => <StatusChip status={row.kycStatus} /> },
    { field: 'status', header: 'Status', align: 'center', render: (row) => <StatusChip status={row.status} /> },
    {
      field: 'lastLogin',
      header: 'Last login',
      minWidth: 130,
      render: (row) => (
        <Typography variant="caption" color="text.secondary">{timeAgo(row.lastLogin)}</Typography>
      ),
    },
    {
      field: 'actions',
      header: 'Actions',
      align: 'right',
      minWidth: 200,
      render: (row) => (
        <Stack direction="row" spacing={1} justifyContent="flex-end">
          <Button size="small" startIcon={<VisibilityIcon />} onClick={() => setDetail({ open: true, user: row })}>
            View
          </Button>
          {row.status === 'ACTIVE' ? (
            <Button size="small" color="error" startIcon={<BlockIcon />} onClick={() => setConfirm({ open: true, user: row })}>
              Suspend
            </Button>
          ) : (
            <Button size="small" color="success" startIcon={<CheckCircleIcon />} onClick={() => setConfirm({ open: true, user: row })}>
              Reactivate
            </Button>
          )}
        </Stack>
      ),
    },
  ];

  return (
    <Box className="aus-fade-in">
      <PageHeader
        title="User Management"
        subtitle="Customer accounts, access and compliance status"
        action={
          <Button variant="outlined" startIcon={<FileDownloadIcon />} onClick={handleExport}>
            Export users
          </Button>
        }
      />

      <Alert severity="info" sx={{ mb: 2.5 }}>
        Suspending a user blocks all channels immediately and is written to the audit log.
      </Alert>

      <Grid container spacing={2.5} sx={{ mb: 0.5 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Total users" value={stats.total} icon={GroupsIcon} accent={brand.blue} footer="customer accounts" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Active" value={stats.active} icon={CheckCircleIcon} accent={brand.green} footer="full access" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Suspended" value={stats.suspended} icon={BlockIcon} accent={brand.red} footer="access blocked" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Pending KYC" value={stats.pendingKyc} icon={VerifiedUserIcon} accent={brand.gold} footer="awaiting review" loading={loading} />
        </Grid>
      </Grid>

      <Box sx={{ mt: 2.5 }}>
        <SectionCard title="All users" subtitle={`${filtered.length} of ${users.length} shown`} contentSx={{ pt: 2 }}>
          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid item xs={12} sm={8}>
              <TextField
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name or email"
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  ),
                }}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <Select fullWidth value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <MenuItem value="ALL">All statuses</MenuItem>
                <MenuItem value="ACTIVE">Active</MenuItem>
                <MenuItem value="SUSPENDED">Suspended</MenuItem>
              </Select>
            </Grid>
          </Grid>
          <DataTable columns={columns} rows={filtered} loading={loading} emptyMessage="No users match your filters." />
        </SectionCard>
      </Box>

      {/* Confirm status change */}
      <Dialog open={confirm.open} onClose={() => setConfirm({ open: false, user: null })} maxWidth="xs" fullWidth>
        <DialogTitle>{confirm.user?.status === 'ACTIVE' ? 'Suspend user?' : 'Reactivate user?'}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            {confirm.user?.status === 'ACTIVE'
              ? `This will immediately block all channels for ${confirm.user?.fullName} (${confirm.user?.customerId}).`
              : `This will restore full access for ${confirm.user?.fullName} (${confirm.user?.customerId}).`}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm({ open: false, user: null })}>Cancel</Button>
          <Button variant="contained" color={confirm.user?.status === 'ACTIVE' ? 'error' : 'primary'} onClick={handleConfirm}>
            {confirm.user?.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* User detail drawer */}
      <Drawer
        anchor="right"
        open={detail.open}
        onClose={() => setDetail({ open: false, user: null })}
        PaperProps={{ sx: { width: { xs: '100%', sm: 420 } } }}
      >
        <Box sx={{ p: 3 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
            <Typography variant="h6" fontWeight={700}>User details</Typography>
            <IconButton onClick={() => setDetail({ open: false, user: null })}>
              <CloseIcon />
            </IconButton>
          </Stack>
          {detail.user && (
            <Stack spacing={2.5}>
              <Stack direction="row" spacing={2} alignItems="center">
                <Avatar sx={{ bgcolor: detail.user.avatarColor || brand.blue, width: 52, height: 52 }}>
                  {initials(detail.user.fullName)}
                </Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="subtitle1" fontWeight={700}>{detail.user.fullName}</Typography>
                  <Typography variant="caption" color="text.secondary">{detail.user.email}</Typography>
                </Box>
              </Stack>
              <Divider />
              <Stack spacing={1.5}>
                <DetailRow label="Customer ID" value={detail.user.customerId} />
                <DetailRow label="Mobile" value={detail.user.mobile} />
                <DetailRow label="Role" value={detail.user.role} />
                <DetailRow label="Accounts" value={detail.user.accountCount} />
                <DetailRow label="KYC" value={<StatusChip status={detail.user.kycStatus} />} />
                <DetailRow label="Status" value={<StatusChip status={detail.user.status} />} />
                <DetailRow label="Joined" value={formatDate(detail.user.createdAt)} />
                <DetailRow label="Last login" value={formatDateTime(detail.user.lastLogin)} />
              </Stack>
            </Stack>
          )}
        </Box>
      </Drawer>
    </Box>
  );
}
