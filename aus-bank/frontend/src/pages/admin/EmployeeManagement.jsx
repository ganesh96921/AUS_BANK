﻿import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  MenuItem,
  Select,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import PeopleAltIcon from '@mui/icons-material/PeopleAlt';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import StoreIcon from '@mui/icons-material/Store';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import PersonAddAlt1Icon from '@mui/icons-material/PersonAddAlt1';
import { useSnackbar } from 'notistack';

import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import SectionCard from '../../components/SectionCard';
import StatusChip from '../../components/StatusChip';
import EmptyState from '../../components/EmptyState';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatDate, initials, timeAgo } from '../../utils/format';

const BRANCHES = [
  'MG Road, Bengaluru',
  'Andheri West, Mumbai',
  'Connaught Place, Delhi',
  'Salt Lake, Kolkata',
  'Banjara Hills, Hyderabad',
  'Anna Salai, Chennai',
];
const BRANCHES_COVERED = 12;

function Row({ label, value }) {
  return (
    <Stack direction="row" justifyContent="space-between" spacing={2}>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Typography variant="caption" fontWeight={600}>{value}</Typography>
    </Stack>
  );
}

/**
 * Dependent department + designation dropdowns. Changing the department clears
 * the designation so only designations belonging to the new department are shown.
 */
function AssignmentFields({ departmentId, designationId, departments, designations, loading, onChange, errors = {}, disabled }) {
  const setDepartment = (value) => onChange({ departmentId: value, designationId: '' });

  return (
    <Stack spacing={2}>
      <TextField
        select
        label="Department"
        value={departmentId}
        onChange={(e) => setDepartment(e.target.value)}
        error={Boolean(errors.departmentId)}
        helperText={errors.departmentId}
        disabled={disabled}
      >
        <MenuItem value="">
          <em>Select a department</em>
        </MenuItem>
        {departments.map((department) => (
          <MenuItem key={department.id} value={department.id}>
            {department.name}
          </MenuItem>
        ))}
      </TextField>

      <TextField
        select
        label="Designation"
        value={designationId}
        onChange={(e) => onChange({ departmentId, designationId: e.target.value })}
        error={Boolean(errors.designationId)}
        helperText={errors.designationId}
        disabled={disabled || !departmentId || loading}
      >
        <MenuItem value="">
          <em>
            {!departmentId ? 'Select a department first' : loading ? 'Loading designations…' : 'Select a designation'}
          </em>
        </MenuItem>
        {designations.map((designation) => (
          <MenuItem key={designation.id} value={designation.id}>
            {designation.title}
          </MenuItem>
        ))}
      </TextField>
    </Stack>
  );
}

const emptyForm = {
  fullName: '',
  email: '',
  mobile: '',
  branch: BRANCHES[0],
  departmentId: '',
  designationId: '',
};

export default function EmployeeManagement() {
  const { enqueueSnackbar } = useSnackbar();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState({ open: false, employee: null });
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [rejectFor, setRejectFor] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [deciding, setDeciding] = useState(false);

  // Department / designation master data and assignment UI state.
  const [departments, setDepartments] = useState([]);
  const [departmentsError, setDepartmentsError] = useState('');
  const [formDesignations, setFormDesignations] = useState([]);
  const [loadingFormDesignations, setLoadingFormDesignations] = useState(false);
  const [assign, setAssign] = useState({ open: false, employee: null, departmentId: '', designationId: '' });
  const [assignDesignations, setAssignDesignations] = useState([]);
  const [loadingAssignDesignations, setLoadingAssignDesignations] = useState(false);
  const [assignErrors, setAssignErrors] = useState({});
  const [savingAssign, setSavingAssign] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .getDepartments()
      .then((rows) => active && setDepartments(rows))
      .catch((err) => active && setDepartmentsError(err.message || 'Could not load departments.'));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getAdminEmployees()
      .then((rows) => active && setEmployees(rows))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(
    () => ({
      total: employees.length,
      active: employees.filter((e) => e.status === 'ACTIVE').length,
      pendingKyc: employees.filter((e) => e.kycStatus === 'PENDING').length,
    }),
    [employees],
  );

  const pendingRequests = useMemo(() => employees.filter((e) => e.status === 'PENDING'), [employees]);
  const directory = useMemo(() => employees.filter((e) => e.status !== 'PENDING'), [employees]);

  const approve = async (employee) => {
    try {
      const updated = await api.approveEmployee(employee.id);
      setEmployees((prev) => prev.map((e) => (e.id === employee.id ? { ...e, ...updated } : e)));
      enqueueSnackbar(`${employee.fullName} approved. They can now sign in.`, { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not approve the registration.', { variant: 'error' });
    }
  };

  const confirmReject = async () => {
    setDeciding(true);
    try {
      const updated = await api.rejectEmployee(rejectFor.id, rejectReason.trim());
      setEmployees((prev) => prev.map((e) => (e.id === rejectFor.id ? { ...e, ...updated } : e)));
      enqueueSnackbar(`${rejectFor.fullName}'s registration was rejected.`, { variant: 'info' });
      setRejectFor(null);
      setRejectReason('');
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not reject the registration.', { variant: 'error' });
    } finally {
      setDeciding(false);
    }
  };

  const handleToggle = async (employee, checked) => {
    const nextStatus = checked ? 'ACTIVE' : 'SUSPENDED';
    try {
      const updated = await api.setUserStatus(employee.id, nextStatus);
      setEmployees((prev) => prev.map((e) => (e.id === employee.id ? { ...e, ...updated } : e)));
      enqueueSnackbar(`${employee.fullName} is now ${nextStatus.toLowerCase()}.`, { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not update access.', { variant: 'error' });
    }
  };

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  /** Loads the designations that belong to a department, for a dependent dropdown. */
  const loadDesignations = async (departmentId, setter, setLoadingState) => {
    if (!departmentId) {
      setter([]);
      return;
    }
    setLoadingState(true);
    try {
      setter(await api.getDesignations(departmentId));
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not load designations.', { variant: 'error' });
      setter([]);
    } finally {
      setLoadingState(false);
    }
  };

  const handleFormAssignment = ({ departmentId, designationId }) => {
    const changedDepartment = departmentId !== form.departmentId;
    setForm((prev) => ({ ...prev, departmentId, designationId }));
    setErrors((prev) => ({ ...prev, departmentId: undefined, designationId: undefined }));
    if (changedDepartment) {
      loadDesignations(departmentId, setFormDesignations, setLoadingFormDesignations);
    }
  };

  const openAssign = async (employee) => {
    const currentDepartment = departments.find((d) => d.name === employee.department);
    setAssign({ open: true, employee, departmentId: currentDepartment?.id || '', designationId: '' });
    setAssignErrors({});
    setAssignDesignations([]);
    if (!currentDepartment) return;
    setLoadingAssignDesignations(true);
    try {
      const rows = await api.getDesignations(currentDepartment.id);
      setAssignDesignations(rows);
      const current = rows.find((d) => d.title === employee.designation);
      setAssign((prev) => ({ ...prev, designationId: current?.id || '' }));
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not load designations.', { variant: 'error' });
    } finally {
      setLoadingAssignDesignations(false);
    }
  };

  const handleAssignChange = ({ departmentId, designationId }) => {
    const changedDepartment = departmentId !== assign.departmentId;
    setAssign((prev) => ({ ...prev, departmentId, designationId }));
    setAssignErrors({});
    if (changedDepartment) {
      loadDesignations(departmentId, setAssignDesignations, setLoadingAssignDesignations);
    }
  };

  const saveAssignment = async () => {
    const next = {};
    if (!assign.departmentId) next.departmentId = 'Select a department.';
    if (!assign.designationId) next.designationId = 'Select a designation.';
    setAssignErrors(next);
    if (Object.keys(next).length > 0) return;

    setSavingAssign(true);
    try {
      const updated = await api.assignEmployee(assign.employee.id, {
        departmentId: assign.departmentId,
        designationId: assign.designationId,
      });
      setEmployees((prev) => prev.map((e) => (e.id === updated.id ? { ...e, ...updated } : e)));
      enqueueSnackbar(`${updated.fullName} assigned to ${updated.department} · ${updated.designation}.`, {
        variant: 'success',
      });
      setAssign({ open: false, employee: null, departmentId: '', designationId: '' });
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not save the assignment.', { variant: 'error' });
    } finally {
      setSavingAssign(false);
    }
  };

  const validate = () => {
    const next = {};
    if (!form.fullName.trim()) next.fullName = 'Full name is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Enter a valid email.';
    if (!/^\d{10}$/.test(form.mobile.trim())) next.mobile = 'Enter a 10-digit mobile number.';
    if (!form.departmentId) next.departmentId = 'Select a department.';
    if (!form.designationId) next.designationId = 'Select a designation.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleInvite = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const res = await api.createEmployee({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        mobile: form.mobile.trim(),
        // Employment details are administrator-managed and read-only on the employee's profile.
        departmentId: form.departmentId,
        designationId: form.designationId,
      });
      const created = res?.employee || res;
      if (created) setEmployees((prev) => [created, ...prev]);
      enqueueSnackbar(
        res?.temporaryPassword
          ? `${form.fullName.trim()} added. Temporary password: ${res.temporaryPassword}`
          : `${form.fullName.trim()} added to the staff directory.`,
        { variant: 'success' },
      );
      setAddOpen(false);
      setForm(emptyForm);
      setFormDesignations([]);
      setErrors({});
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not add the employee.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box className="aus-fade-in">
      <PageHeader
        title="Employee Management"
        subtitle="Bank staff, roles and access"
        action={
          <Button variant="contained" startIcon={<PersonAddAlt1Icon />} onClick={() => setAddOpen(true)}>
            Add employee
          </Button>
        }
      />

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Total employees" value={stats.total} icon={PeopleAltIcon} accent={brand.blue} footer="bank staff" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Active" value={stats.active} icon={CheckCircleIcon} accent={brand.green} footer="able to sign in" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Branches covered" value={BRANCHES_COVERED} icon={StoreIcon} accent={brand.gold} footer="across India" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Pending staff KYC" value={stats.pendingKyc} icon={VerifiedUserIcon} accent={brand.red} footer="awaiting review" loading={loading} />
        </Grid>

        {pendingRequests.length > 0 && (
          <Grid item xs={12}>
            <SectionCard
              title="Registration requests"
              subtitle="Employees who registered with a referral code and await approval"
            >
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
                        <Typography variant="subtitle1" fontWeight={700} noWrap>
                          {req.fullName}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" display="block" noWrap>
                          {req.email} · {req.customerId}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Requested {timeAgo(req.createdAt)}
                        </Typography>
                      </Box>
                    </Stack>
                    <Stack direction="row" spacing={1}>
                      <Button variant="contained" color="success" startIcon={<CheckCircleIcon />} onClick={() => approve(req)}>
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
            </SectionCard>
          </Grid>
        )}

        <Grid item xs={12}>
          <SectionCard title="Staff directory" subtitle="Roles, contact and access control">
            {!loading && directory.length === 0 ? (
              <EmptyState title="No employees yet" description="Invite your first staff member to get started." />
            ) : (
              <Grid container spacing={2}>
                {directory.map((emp) => (
                  <Grid item xs={12} sm={6} lg={4} key={emp.id}>
                    <Box
                      sx={{
                        border: `1px solid ${brand.border}`,
                        borderRadius: 3,
                        p: 2.5,
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        transition: 'box-shadow .18s ease',
                        '&:hover': { boxShadow: 3 },
                      }}
                    >
                      <Stack direction="row" spacing={2} alignItems="center">
                        <Avatar sx={{ bgcolor: emp.avatarColor || brand.blue, width: 48, height: 48 }}>
                          {initials(emp.fullName)}
                        </Avatar>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="subtitle1" fontWeight={700} noWrap>{emp.fullName}</Typography>
                          <Typography variant="caption" color="text.secondary" display="block" noWrap>{emp.email}</Typography>
                        </Box>
                        <Chip size="small" label="Employee" color="primary" />
                      </Stack>

                      <Stack spacing={1} sx={{ mt: 2, flex: 1 }}>
                        <Row label="Mobile" value={emp.mobile} />
                        <Row label="Employee ID" value={emp.customerId} />
                        <Row label="Department" value={emp.department || '—'} />
                        <Row label="Designation" value={emp.designation || '—'} />
                        <Row label="Joined" value={formatDate(emp.createdAt)} />
                        <Row label="Last login" value={timeAgo(emp.lastLogin)} />
                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                          <Typography variant="caption" color="text.secondary">Status</Typography>
                          <StatusChip status={emp.status} />
                        </Stack>
                      </Stack>

                      <Divider sx={{ my: 2 }} />

                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Stack direction="row" spacing={0.5}>
                          <Button size="small" onClick={() => setDetail({ open: true, employee: emp })}>
                            View profile
                          </Button>
                          <Button size="small" onClick={() => openAssign(emp)}>
                            Assign
                          </Button>
                        </Stack>
                        <FormControlLabel
                          labelPlacement="start"
                          sx={{ m: 0 }}
                          control={
                            <Switch
                              color="success"
                              checked={emp.status === 'ACTIVE'}
                              onChange={(e) => handleToggle(emp, e.target.checked)}
                            />
                          }
                          label={<Typography variant="caption">Active</Typography>}
                        />
                      </Stack>
                    </Box>
                  </Grid>
                ))}
              </Grid>
            )}
          </SectionCard>
        </Grid>
      </Grid>

      {/* Profile dialog */}
      <Dialog open={detail.open} onClose={() => setDetail({ open: false, employee: null })} maxWidth="xs" fullWidth>
        <DialogTitle>Employee profile</DialogTitle>
        <DialogContent>
          {detail.employee && (
            <Stack spacing={2.5}>
              <Stack direction="row" spacing={2} alignItems="center">
                <Avatar sx={{ bgcolor: detail.employee.avatarColor || brand.blue, width: 52, height: 52 }}>
                  {initials(detail.employee.fullName)}
                </Avatar>
                <Box>
                  <Typography variant="subtitle1" fontWeight={700}>{detail.employee.fullName}</Typography>
                  <Stack direction="row" spacing={1} sx={{ mt: 0.5 }}>
                    <Chip size="small" label="Employee" color="primary" />
                    <StatusChip status={detail.employee.status} />
                  </Stack>
                </Box>
              </Stack>
              <Divider />
              <Stack spacing={1.5}>
                <Row label="Employee ID" value={detail.employee.customerId} />
                <Row label="Email" value={detail.employee.email} />
                <Row label="Mobile" value={detail.employee.mobile} />
                <Row label="Department" value={detail.employee.department || '—'} />
                <Row label="Designation" value={detail.employee.designation || '—'} />
                <Row label="KYC" value={detail.employee.kycStatus} />
                <Row label="Joined" value={formatDate(detail.employee.createdAt)} />
                <Row label="Last login" value={timeAgo(detail.employee.lastLogin)} />
              </Stack>
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetail({ open: false, employee: null })}>Close</Button>
          <Button
            variant="contained"
            onClick={() => {
              const employee = detail.employee;
              setDetail({ open: false, employee: null });
              openAssign(employee);
            }}
          >
            Assign department
          </Button>
        </DialogActions>
      </Dialog>

      {/* Reject registration dialog */}
      <Dialog open={Boolean(rejectFor)} onClose={() => setRejectFor(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Reject registration</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Reject the registration from <strong>{rejectFor?.fullName}</strong>. You may add an optional reason.
          </Typography>
          <TextField
            label="Reason (optional)"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            multiline
            minRows={2}
            fullWidth
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRejectFor(null)} disabled={deciding}>Cancel</Button>
          <Button variant="contained" color="error" onClick={confirmReject} disabled={deciding}>
            Reject
          </Button>
        </DialogActions>
      </Dialog>

      {/* Add employee dialog */}
      <Dialog open={addOpen} onClose={() => setAddOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Add employee</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Full name"
              value={form.fullName}
              onChange={(e) => setField('fullName', e.target.value)}
              error={Boolean(errors.fullName)}
              helperText={errors.fullName}
            />
            <TextField
              label="Email"
              value={form.email}
              onChange={(e) => setField('email', e.target.value)}
              error={Boolean(errors.email)}
              helperText={errors.email}
            />
            <TextField
              label="Mobile"
              value={form.mobile}
              onChange={(e) => setField('mobile', e.target.value)}
              error={Boolean(errors.mobile)}
              helperText={errors.mobile}
            />
            <Select fullWidth value={form.branch} onChange={(e) => setField('branch', e.target.value)}>
              {BRANCHES.map((b) => (
                <MenuItem key={b} value={b}>{b}</MenuItem>
              ))}
            </Select>
            {departmentsError && <Alert severity="error">{departmentsError}</Alert>}
            <AssignmentFields
              departmentId={form.departmentId}
              designationId={form.designationId}
              departments={departments}
              designations={formDesignations}
              loading={loadingFormDesignations}
              onChange={handleFormAssignment}
              errors={errors}
              disabled={saving}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddOpen(false)} disabled={saving}>Cancel</Button>
          <Button variant="contained" onClick={handleInvite} disabled={saving}>Add employee</Button>
        </DialogActions>
      </Dialog>

      {/* Assign department / designation dialog */}
      <Dialog
        open={assign.open}
        onClose={() => setAssign({ open: false, employee: null, departmentId: '', designationId: '' })}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Assign department &amp; designation</DialogTitle>
        <DialogContent>
          {assign.employee && (
            <Stack spacing={2} sx={{ mt: 1 }}>
              <Stack direction="row" spacing={2} alignItems="center">
                <Avatar sx={{ bgcolor: assign.employee.avatarColor || brand.blue, width: 44, height: 44 }}>
                  {initials(assign.employee.fullName)}
                </Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="subtitle2" fontWeight={700} noWrap>
                    {assign.employee.fullName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {assign.employee.customerId}
                  </Typography>
                </Box>
              </Stack>
              <Divider />
              {departmentsError && <Alert severity="error">{departmentsError}</Alert>}
              <AssignmentFields
                departmentId={assign.departmentId}
                designationId={assign.designationId}
                departments={departments}
                designations={assignDesignations}
                loading={loadingAssignDesignations}
                onChange={handleAssignChange}
                errors={assignErrors}
                disabled={savingAssign}
              />
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setAssign({ open: false, employee: null, departmentId: '', designationId: '' })}
            disabled={savingAssign}
          >
            Cancel
          </Button>
          <Button variant="contained" onClick={saveAssignment} disabled={savingAssign}>
            Save assignment
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
