import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import BlockIcon from '@mui/icons-material/Block';
import HistoryIcon from '@mui/icons-material/History';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import AddCardIcon from '@mui/icons-material/AddCard';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { useSnackbar } from 'notistack';

import PageHeader from '../../components/PageHeader';
import SectionCard from '../../components/SectionCard';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import EmptyState from '../../components/EmptyState';
import StatusChip from '../../components/StatusChip';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { adminPermissionOptions } from '../../config/navigation';
import { formatDate, formatDateTime, initials, timeAgo } from '../../utils/format';

const ADMIN_TYPE_LABEL = { SUPER: 'Main Administrator', SUB: 'Sub Administrator' };

const emptyBlockForm = { reason: '', remarks: '' };

export default function AdministratorManagement() {
  const { enqueueSnackbar } = useSnackbar();

  const [admins, setAdmins] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [codes, setCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [approveFor, setApproveFor] = useState(null);
  const [selectedPermissions, setSelectedPermissions] = useState([]);
  const [rejectFor, setRejectFor] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [blockFor, setBlockFor] = useState(null);
  const [blockForm, setBlockForm] = useState(emptyBlockForm);
  const [unblockFor, setUnblockFor] = useState(null);
  const [historyFor, setHistoryFor] = useState(null);
  const [historyRows, setHistoryRows] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const [expiryDays, setExpiryDays] = useState(7);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [adminRows, codeRows, employeeRows] = await Promise.all([
        api.getAdministrators(),
        api.getReferralCodes(),
        api.getAdminEmployees(),
      ]);
      setAdmins(Array.isArray(adminRows) ? adminRows : []);
      setCodes(Array.isArray(codeRows) ? codeRows : []);
      setEmployees(Array.isArray(employeeRows) ? employeeRows : []);
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not load administrators.', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [enqueueSnackbar]);

  useEffect(() => {
    load();
  }, [load]);

  // Pending staff registrations from both administrators and employees share one queue.
  const pendingRequests = useMemo(
    () => [
      ...admins.filter((a) => a.status === 'PENDING').map((a) => ({ ...a, kind: 'ADMIN' })),
      ...employees.filter((e) => e.status === 'PENDING').map((e) => ({ ...e, kind: 'EMPLOYEE' })),
    ],
    [admins, employees],
  );
  const stats = useMemo(
    () => ({
      total: admins.length,
      active: admins.filter((a) => a.status === 'ACTIVE').length,
      pending: pendingRequests.length,
      blocked: admins.filter((a) => a.status === 'BLOCKED').length,
    }),
    [admins, pendingRequests],
  );

  const replaceAdmin = (updated) =>
    setAdmins((prev) => prev.map((a) => (a.id === updated.id ? { ...a, ...updated } : a)));

  const replaceEmployee = (updated) =>
    setEmployees((prev) => prev.map((e) => (e.id === updated.id ? { ...e, ...updated } : e)));

  /* ------------------------------ approve flow ----------------------------- */
  const openApprove = (request) => {
    // Employees have no module permissions — approve them straight away.
    if (request.kind === 'EMPLOYEE') {
      approveEmployee(request);
      return;
    }
    setApproveFor(request);
    setSelectedPermissions(Array.isArray(request.permissions) ? request.permissions : []);
  };

  const approveEmployee = async (employee) => {
    try {
      const updated = await api.approveEmployee(employee.id);
      replaceEmployee(updated);
      enqueueSnackbar(`${employee.fullName} approved. They can now sign in.`, { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not approve the registration.', { variant: 'error' });
    }
  };

  const togglePermission = (value) =>
    setSelectedPermissions((prev) =>
      prev.includes(value) ? prev.filter((p) => p !== value) : [...prev, value],
    );

  const confirmApprove = async () => {
    setBusy(true);
    try {
      const updated = await api.approveAdministrator(approveFor.id, selectedPermissions);
      replaceAdmin(updated);
      enqueueSnackbar(`${approveFor.fullName} approved as a Sub Administrator.`, { variant: 'success' });
      setApproveFor(null);
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not approve the registration.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  /* ------------------------------ reject flow ------------------------------ */
  const confirmReject = async () => {
    setBusy(true);
    try {
      const isEmployee = rejectFor.kind === 'EMPLOYEE';
      const updated = isEmployee
        ? await api.rejectEmployee(rejectFor.id, rejectReason.trim())
        : await api.rejectAdministrator(rejectFor.id, rejectReason.trim());
      if (isEmployee) replaceEmployee(updated);
      else replaceAdmin(updated);
      enqueueSnackbar(`${rejectFor.fullName}'s registration was rejected.`, { variant: 'info' });
      setRejectFor(null);
      setRejectReason('');
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not reject the registration.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  /* ------------------------------- block flow ------------------------------ */
  const confirmBlock = async () => {
    if (!blockForm.reason.trim()) {
      enqueueSnackbar('A reason is required to block an administrator.', { variant: 'warning' });
      return;
    }
    setBusy(true);
    try {
      const updated = await api.blockAdministrator(blockFor.id, {
        reason: blockForm.reason.trim(),
        remarks: blockForm.remarks.trim(),
      });
      replaceAdmin(updated);
      enqueueSnackbar(`${blockFor.fullName} is now blocked. Active sessions were revoked.`, { variant: 'success' });
      setBlockFor(null);
      setBlockForm(emptyBlockForm);
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not block the administrator.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const confirmUnblock = async () => {
    setBusy(true);
    try {
      const updated = await api.unblockAdministrator(unblockFor.id);
      replaceAdmin(updated);
      enqueueSnackbar(`${unblockFor.fullName} is active again.`, { variant: 'success' });
      setUnblockFor(null);
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not unblock the administrator.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  /* ------------------------------ history flow ----------------------------- */
  const openHistory = async (admin) => {
    setHistoryFor(admin);
    setHistoryRows([]);
    setHistoryLoading(true);
    try {
      const rows = await api.getAdministratorHistory(admin.id);
      setHistoryRows(Array.isArray(rows) ? rows : []);
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not load the history.', { variant: 'error' });
    } finally {
      setHistoryLoading(false);
    }
  };

  /* --------------------------- referral code flow -------------------------- */
  const issueCode = async () => {
    setBusy(true);
    try {
      const created = await api.createReferralCode({ expiryDays: Number(expiryDays) });
      setCodes((prev) => [created, ...prev]);
      enqueueSnackbar(`Referral code ${created.code} issued.`, { variant: 'success' });
      setIssueOpen(false);
      setExpiryDays(7);
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not issue a referral code.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const copyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      enqueueSnackbar(`${code} copied to clipboard.`, { variant: 'success' });
    } catch {
      enqueueSnackbar('Copy failed. Please copy the code manually.', { variant: 'warning' });
    }
  };

  /* ------------------------------- columns --------------------------------- */
  const adminColumns = [
    {
      field: 'fullName',
      header: 'Administrator',
      minWidth: 220,
      render: (row) => (
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Avatar sx={{ bgcolor: row.avatarColor || brand.navy, width: 36, height: 36, fontSize: 14 }}>
            {initials(row.fullName)}
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" fontWeight={700} noWrap>
              {row.fullName}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap display="block">
              {row.email}
            </Typography>
          </Box>
        </Stack>
      ),
    },
    { field: 'customerId', header: 'Admin ID', minWidth: 120 },
    {
      field: 'adminType',
      header: 'Type',
      minWidth: 150,
      render: (row) => (
        <Chip
          size="small"
          label={ADMIN_TYPE_LABEL[row.adminType] || 'Administrator'}
          color={row.adminType === 'SUPER' ? 'warning' : 'default'}
          variant={row.adminType === 'SUPER' ? 'filled' : 'outlined'}
        />
      ),
    },
    {
      field: 'permissions',
      header: 'Access',
      minWidth: 220,
      render: (row) =>
        row.adminType === 'SUPER' ? (
          <Typography variant="caption" color="text.secondary">
            Full console access
          </Typography>
        ) : (row.permissions || []).length === 0 ? (
          <Typography variant="caption" color="text.secondary">
            No modules granted
          </Typography>
        ) : (
          <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
            {row.permissions.map((p) => (
              <Chip key={p} size="small" variant="outlined" label={p} />
            ))}
          </Stack>
        ),
    },
    { field: 'status', header: 'Status', minWidth: 110, render: (row) => <StatusChip status={row.status} /> },
    {
      field: 'lastLogin',
      header: 'Last login',
      minWidth: 120,
      render: (row) => (
        <Typography variant="caption" color="text.secondary">
          {row.lastLogin ? timeAgo(row.lastLogin) : 'Never'}
        </Typography>
      ),
    },
    {
      field: 'actions',
      header: 'Actions',
      align: 'right',
      minWidth: 160,
      render: (row) => (
        <Stack direction="row" spacing={0.5} justifyContent="flex-end" alignItems="center">
          <Tooltip title="History">
            <IconButton size="small" onClick={() => openHistory(row)}>
              <HistoryIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          {row.status === 'BLOCKED' ? (
            <Button size="small" color="success" onClick={() => setUnblockFor(row)}>
              Unblock
            </Button>
          ) : row.adminType === 'SUPER' ? (
            <Tooltip title="The Main Administrator cannot be blocked">
              <span>
                <Button size="small" disabled startIcon={<BlockIcon fontSize="small" />}>
                  Block
                </Button>
              </span>
            </Tooltip>
          ) : (
            <Button
              size="small"
              color="error"
              startIcon={<BlockIcon fontSize="small" />}
              onClick={() => {
                setBlockFor(row);
                setBlockForm(emptyBlockForm);
              }}
            >
              Block
            </Button>
          )}
        </Stack>
      ),
    },
  ];

  const codeColumns = [
    {
      field: 'code',
      header: 'Referral code',
      minWidth: 180,
      render: (row) => (
        <Stack direction="row" spacing={0.5} alignItems="center">
          <Typography variant="body2" fontWeight={700} sx={{ fontFamily: 'monospace' }}>
            {row.code}
          </Typography>
          <Tooltip title="Copy">
            <IconButton size="small" onClick={() => copyCode(row.code)}>
              <ContentCopyIcon sx={{ fontSize: 15 }} />
            </IconButton>
          </Tooltip>
        </Stack>
      ),
    },
    { field: 'status', header: 'Status', minWidth: 110, render: (row) => <StatusChip status={row.status} /> },
    { field: 'createdBy', header: 'Issued by', minWidth: 150 },
    {
      field: 'createdAt',
      header: 'Issued',
      minWidth: 140,
      render: (row) => <Typography variant="caption" color="text.secondary">{formatDate(row.createdAt)}</Typography>,
    },
    {
      field: 'expiresAt',
      header: 'Expires',
      minWidth: 140,
      render: (row) => <Typography variant="caption" color="text.secondary">{formatDateTime(row.expiresAt)}</Typography>,
    },
    {
      field: 'usedByEmail',
      header: 'Used by',
      minWidth: 180,
      render: (row) =>
        row.usedBy ? (
          <Typography variant="caption" color="text.secondary">
            {row.usedByEmail || row.usedBy}
          </Typography>
        ) : (
          <Typography variant="caption" color="text.disabled">
            —
          </Typography>
        ),
    },
  ];

  const historyColumns = [
    {
      field: 'action',
      header: 'Action',
      minWidth: 160,
      render: (row) => <Chip size="small" variant="outlined" label={String(row.action || '').replace(/_/g, ' ')} />,
    },
    { field: 'target', header: 'Detail', minWidth: 240 },
    { field: 'severity', header: 'Severity', minWidth: 100 },
    {
      field: 'timestamp',
      header: 'When',
      minWidth: 160,
      render: (row) => <Typography variant="caption" color="text.secondary">{formatDateTime(row.timestamp)}</Typography>,
    },
  ];

  return (
    <Box className="aus-fade-in">
      <PageHeader
        title="Administrator Management"
        subtitle="Review registrations, manage access and issue invitation codes"
        action={
          <Button variant="contained" startIcon={<AddCardIcon />} onClick={() => setIssueOpen(true)}>
            Issue referral code
          </Button>
        }
      />

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Administrators" value={stats.total} icon={AdminPanelSettingsIcon} accent={brand.navy} footer="in the console" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Active" value={stats.active} icon={VerifiedUserIcon} accent={brand.green} footer="able to sign in" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Pending requests" value={stats.pending} icon={HistoryIcon} accent={brand.gold} footer="awaiting approval" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Blocked" value={stats.blocked} icon={BlockIcon} accent={brand.red} footer="sessions revoked" loading={loading} />
        </Grid>

        {/* Registration requests */}
        <Grid item xs={12}>
          <SectionCard
            title="Registration requests"
            subtitle="Administrators and employees who registered with a referral code and await approval"
          >
            {!loading && pendingRequests.length === 0 ? (
              <EmptyState
                icon={CheckCircleIcon}
                title="No pending requests"
                description="New administrator and employee registrations that use a referral code will appear here for review."
              />
            ) : (
              <Stack spacing={2}>
                {pendingRequests.map((req) => (
                  <Box
                    key={req.id}
                    sx={{
                      border: `1px solid ${brand.border}`,
                      borderRadius: 3,
                      p: 2,
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 2,
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <Stack direction="row" spacing={2} alignItems="center" sx={{ minWidth: 0 }}>
                      <Avatar sx={{ bgcolor: req.avatarColor || brand.gold, width: 44, height: 44 }}>
                        {initials(req.fullName)}
                      </Avatar>
                      <Box sx={{ minWidth: 0 }}>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Typography variant="subtitle1" fontWeight={700} noWrap>
                            {req.fullName}
                          </Typography>
                          <Chip
                            size="small"
                            label={req.kind === 'EMPLOYEE' ? 'Employee' : 'Administrator'}
                            color={req.kind === 'EMPLOYEE' ? 'primary' : 'warning'}
                            variant={req.kind === 'EMPLOYEE' ? 'filled' : 'outlined'}
                          />
                        </Stack>
                        <Typography variant="caption" color="text.secondary" display="block" noWrap>
                          {req.email} · {req.customerId}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Requested {timeAgo(req.createdAt)}
                        </Typography>
                      </Box>
                    </Stack>
                    <Stack direction="row" spacing={1}>
                      <Button
                        variant="contained"
                        color="success"
                        startIcon={<CheckCircleIcon />}
                        onClick={() => openApprove(req)}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="outlined"
                        color="error"
                        startIcon={<CancelIcon />}
                        onClick={() => {
                          setRejectFor(req);
                          setRejectReason('');
                        }}
                      >
                        Reject
                      </Button>
                    </Stack>
                  </Box>
                ))}
              </Stack>
            )}
          </SectionCard>
        </Grid>

        {/* Administrators directory */}
        <Grid item xs={12}>
          <SectionCard title="Administrators" subtitle="Main and Sub Administrators with access to the console">
            <DataTable
              columns={adminColumns}
              rows={admins}
              loading={loading}
              emptyMessage="No administrators to display."
            />
          </SectionCard>
        </Grid>

        {/* Referral codes */}
        <Grid item xs={12}>
          <SectionCard
            title="Referral codes"
            subtitle="Single-use invitation codes that authorise a Sub Administrator to register"
          >
            <DataTable
              columns={codeColumns}
              rows={codes}
              loading={loading}
              emptyMessage="No referral codes issued yet."
            />
          </SectionCard>
        </Grid>
      </Grid>

      {/* Approve dialog */}
      <Dialog open={Boolean(approveFor)} onClose={() => setApproveFor(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Approve registration</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            Grant module access to <strong>{approveFor?.fullName}</strong>. They become a Sub Administrator when approved.
          </DialogContentText>
          <Stack spacing={0.5}>
            {adminPermissionOptions.map((opt) => (
              <FormControlLabel
                key={opt.value}
                control={
                  <Checkbox
                    size="small"
                    checked={selectedPermissions.includes(opt.value)}
                    onChange={() => togglePermission(opt.value)}
                  />
                }
                label={<Typography variant="body2">{opt.label}</Typography>}
              />
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setApproveFor(null)} disabled={busy}>Cancel</Button>
          <Button variant="contained" color="success" onClick={confirmApprove} disabled={busy}>
            Approve
          </Button>
        </DialogActions>
      </Dialog>

      {/* Reject dialog */}
      <Dialog open={Boolean(rejectFor)} onClose={() => setRejectFor(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Reject registration</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            Reject the registration from <strong>{rejectFor?.fullName}</strong>. You may add an optional reason.
          </DialogContentText>
          <TextField
            label="Reason (optional)"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            multiline
            minRows={2}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRejectFor(null)} disabled={busy}>Cancel</Button>
          <Button variant="contained" color="error" onClick={confirmReject} disabled={busy}>
            Reject
          </Button>
        </DialogActions>
      </Dialog>

      {/* Block dialog */}
      <Dialog open={Boolean(blockFor)} onClose={() => setBlockFor(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Block administrator</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 2 }}>
            Blocking <strong>{blockFor?.fullName}</strong> immediately revokes all of their active sessions.
          </Alert>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            <TextField
              label="Reason"
              required
              value={blockForm.reason}
              onChange={(e) => setBlockForm((p) => ({ ...p, reason: e.target.value }))}
            />
            <TextField
              label="Remarks (optional)"
              value={blockForm.remarks}
              onChange={(e) => setBlockForm((p) => ({ ...p, remarks: e.target.value }))}
              multiline
              minRows={2}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBlockFor(null)} disabled={busy}>Cancel</Button>
          <Button variant="contained" color="error" onClick={confirmBlock} disabled={busy}>
            Block
          </Button>
        </DialogActions>
      </Dialog>

      {/* Unblock dialog */}
      <Dialog open={Boolean(unblockFor)} onClose={() => setUnblockFor(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Unblock administrator</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Restore access for <strong>{unblockFor?.fullName}</strong>? They will be able to sign in again.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setUnblockFor(null)} disabled={busy}>Cancel</Button>
          <Button variant="contained" color="success" onClick={confirmUnblock} disabled={busy}>
            Unblock
          </Button>
        </DialogActions>
      </Dialog>

      {/* History dialog */}
      <Dialog open={Boolean(historyFor)} onClose={() => setHistoryFor(null)} maxWidth="md" fullWidth>
        <DialogTitle>Activity history — {historyFor?.fullName}</DialogTitle>
        <DialogContent>
          <DataTable
            columns={historyColumns}
            rows={historyRows}
            loading={historyLoading}
            emptyMessage="No recorded activity for this administrator."
            pageable={false}
            maxHeight={420}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHistoryFor(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Issue referral code dialog */}
      <Dialog open={issueOpen} onClose={() => setIssueOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Issue referral code</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            Generate a single-use code a new Sub Administrator can use to register.
          </DialogContentText>
          <TextField
            select
            label="Valid for"
            value={expiryDays}
            onChange={(e) => setExpiryDays(e.target.value)}
          >
            {[1, 3, 7, 14, 30].map((d) => (
              <MenuItem key={d} value={d}>
                {d} day{d > 1 ? 's' : ''}
              </MenuItem>
            ))}
          </TextField>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setIssueOpen(false)} disabled={busy}>Cancel</Button>
          <Button variant="contained" onClick={issueCode} disabled={busy}>
            Issue code
          </Button>
        </DialogActions>
      </Dialog>

      <Divider sx={{ mt: 4, mb: 2 }} />
      <Typography variant="caption" color="text.secondary">
        Referral codes are single-use and expire automatically. Blocking an administrator is audited and cannot be
        reversed by the blocked account.
      </Typography>
    </Box>
  );
}
