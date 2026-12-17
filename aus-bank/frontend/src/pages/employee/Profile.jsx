import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  MenuItem,
  Skeleton,
  Stack,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { useSnackbar } from 'notistack';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import SecurityIcon from '@mui/icons-material/Security';
import HistoryIcon from '@mui/icons-material/History';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import ComputerIcon from '@mui/icons-material/Computer';
import PhoneIphoneIcon from '@mui/icons-material/PhoneIphone';
import DevicesIcon from '@mui/icons-material/Devices';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import LockResetIcon from '@mui/icons-material/LockReset';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import AddAPhotoOutlinedIcon from '@mui/icons-material/AddAPhotoOutlined';

import PageHeader from '../../components/PageHeader';
import SectionCard from '../../components/SectionCard';
import StatusChip from '../../components/StatusChip';
import EmptyState from '../../components/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatDate, formatDateTime, initials, timeAgo } from '../../utils/format';

const GENDERS = [
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
  { value: 'OTHER', label: 'Other' },
];

const MAX_PHOTO_BYTES = 300 * 1024;

const emptyForm = {
  fullName: '',
  gender: '',
  dateOfBirth: '',
  address: '',
  city: '',
  state: '',
  pinCode: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  emergencyContactRelation: '',
};

const toForm = (profile) => ({
  fullName: profile?.fullName || '',
  gender: profile?.gender || '',
  dateOfBirth: profile?.dateOfBirth || '',
  address: profile?.address || '',
  city: profile?.city || '',
  state: profile?.state || '',
  pinCode: profile?.pinCode || '',
  emergencyContactName: profile?.emergencyContactName || '',
  emergencyContactPhone: profile?.emergencyContactPhone || '',
  emergencyContactRelation: profile?.emergencyContactRelation || '',
});

const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

const deviceIcon = (os) => {
  const value = String(os || '').toLowerCase();
  if (value.includes('android') || value.includes('ios') || value.includes('iphone')) return PhoneIphoneIcon;
  if (value.includes('mac') || value.includes('linux')) return DevicesIcon;
  return ComputerIcon;
};

function InfoRow({ label, value }) {
  return (
    <Stack direction="row" justifyContent="space-between" spacing={2}>
      <Typography variant="body2" color="text.secondary" sx={{ flexShrink: 0 }}>
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={600} sx={{ textAlign: 'right', wordBreak: 'break-word' }}>
        {value || '—'}
      </Typography>
    </Stack>
  );
}

/** Two-step dialog that verifies a sensitive change (email or mobile) with a one-time code. */
function ContactChangeDialog({ open, field, currentValue, onClose, onDone }) {
  const { enqueueSnackbar } = useSnackbar();
  const [step, setStep] = useState('request');
  const [value, setValue] = useState('');
  const [code, setCode] = useState('');
  const [context, setContext] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setStep('request');
      setValue('');
      setCode('');
      setContext(null);
      setBusy(false);
      setError('');
    }
  }, [open, field]);

  const isEmail = field === 'EMAIL';
  const label = isEmail ? 'new email address' : 'new mobile number';
  const displayCurrent = currentValue || '—';

  const requestCode = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.requestEmployeeContactChange(field, value.trim());
      setContext(res);
      setStep('verify');
      enqueueSnackbar(res.message || 'A verification code has been sent.', {
        variant: res.devCode ? 'info' : 'success',
      });
    } catch (err) {
      setError(err.message || 'Could not start the change.');
    } finally {
      setBusy(false);
    }
  };

  const confirmChange = async () => {
    setBusy(true);
    setError('');
    try {
      const updated = await api.confirmEmployeeContactChange(field, value.trim(), code.trim());
      enqueueSnackbar(isEmail ? 'Email address updated.' : 'Mobile number updated.', { variant: 'success' });
      onDone(updated);
    } catch (err) {
      setError(err.message || 'Could not confirm the change.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 700 }}>
        {isEmail ? 'Change email address' : 'Change mobile number'}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 0.5 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <Typography variant="body2" color="text.secondary">
            For your security, changing your {label} requires a one-time code sent to your registered email.
          </Typography>
          <InfoRow label="Current" value={displayCurrent} />

          {step === 'request' ? (
            <TextField
              autoFocus
              label={isEmail ? 'New email address' : 'New mobile number'}
              type={isEmail ? 'email' : 'text'}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && value.trim() && requestCode()}
            />
          ) : (
            <>
              <Alert severity="info" icon={<VerifiedUserIcon fontSize="small" />}>
                {context?.message}
              </Alert>
              {context?.devCode && (
                <Alert severity="warning">
                  Email delivery is unavailable in this environment. Use code <b>{context.devCode}</b>.
                </Alert>
              )}
              <TextField
                autoFocus
                label="6-digit verification code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                inputProps={{ maxLength: 6, inputMode: 'numeric' }}
                onKeyDown={(e) => e.key === 'Enter' && code.trim() && confirmChange()}
              />
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        {step === 'request' ? (
          <Button variant="contained" onClick={requestCode} disabled={busy || !value.trim()}>
            {busy ? 'Sending…' : 'Send code'}
          </Button>
        ) : (
          <Button variant="contained" onClick={confirmChange} disabled={busy || code.trim().length < 6}>
            {busy ? 'Confirming…' : 'Confirm change'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

export default function EmployeeProfile() {
  const { setUser } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [tab, setTab] = useState(0);
  const [form, setForm] = useState(emptyForm);
  const [baseline, setBaseline] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileInputRef = useRef(null);

  const [contactChange, setContactChange] = useState({ open: false, field: 'EMAIL' });

  const [security, setSecurity] = useState(null);
  const [securityLoading, setSecurityLoading] = useState(true);

  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });
  const [showPassword, setShowPassword] = useState({ current: false, next: false, confirm: false });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [savingPassword, setSavingPassword] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const applyProfile = (p) => {
    setProfile(p);
    const next = toForm(p);
    setForm(next);
    setBaseline(next);
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getEmployeeProfile()
      .then((p) => active && applyProfile(p))
      .catch((err) => active && enqueueSnackbar(err.message || 'Could not load your profile.', { variant: 'error' }))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let active = true;
    setSecurityLoading(true);
    api
      .getEmployeeSecurity()
      .then((data) => active && setSecurity(data))
      .catch((err) => active && enqueueSnackbar(err.message || 'Could not load your login activity.', { variant: 'error' }))
      .finally(() => active && setSecurityLoading(false));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reloadSecurity = async () => {
    try {
      setSecurity(await api.getEmployeeSecurity());
    } catch {
      /* non-fatal */
    }
  };

  const loginHistory = security?.loginHistory || [];
  const activeSessions = security?.activeSessions || [];
  const registeredDevices = security?.registeredDevices || [];

  const dirty = useMemo(
    () => Object.keys(emptyForm).some((key) => (form[key] || '') !== (baseline[key] || '')),
    [form, baseline],
  );

  const setField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const validate = () => {
    const next = {};
    if (!form.fullName.trim()) next.fullName = 'Full name is required';
    if (form.pinCode && !/^\d{4,6}$/.test(form.pinCode)) next.pinCode = 'Postal code must be 4–6 digits';
    if (form.emergencyContactPhone && form.emergencyContactPhone.replace(/\D/g, '').length < 10) {
      next.emergencyContactPhone = 'Enter a valid contact number';
    }
    return next;
  };

  const savePersonal = async (e) => {
    e.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0) {
      enqueueSnackbar('Please fix the highlighted fields.', { variant: 'warning' });
      return;
    }
    setSaving(true);
    try {
      const updated = await api.updateEmployeeProfile({ ...form, fullName: form.fullName.trim() });
      applyProfile(updated);
      setUser((prev) => (prev ? { ...prev, fullName: updated.fullName } : prev));
      enqueueSnackbar('Profile updated.', { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not update your profile.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const onPhotoSelected = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      enqueueSnackbar('Please choose an image file.', { variant: 'warning' });
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      enqueueSnackbar('Please choose an image under 300 KB.', { variant: 'warning' });
      return;
    }
    setUploadingPhoto(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const updated = await api.updateEmployeeProfile({ ...form, profilePhotoUrl: dataUrl });
      applyProfile(updated);
      enqueueSnackbar('Profile photo updated.', { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not upload the photo.', { variant: 'error' });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const removePhoto = async () => {
    setUploadingPhoto(true);
    try {
      // An empty string intentionally clears the stored photo.
      const updated = await api.updateEmployeeProfile({ ...form, profilePhotoUrl: '' });
      applyProfile(updated);
      enqueueSnackbar('Profile photo removed.', { variant: 'info' });
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not remove the photo.', { variant: 'error' });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const togglePassword = (field) => setShowPassword((prev) => ({ ...prev, [field]: !prev[field] }));

  const passwordAdornment = (field) => ({
    endAdornment: (
      <InputAdornment position="end">
        <IconButton edge="end" size="small" onClick={() => togglePassword(field)} aria-label="toggle password visibility">
          {showPassword[field] ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
        </IconButton>
      </InputAdornment>
    ),
  });

  const savePassword = async (e) => {
    e.preventDefault();
    const next = {};
    if (!passwords.current) next.current = 'Enter your current password';
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(passwords.next)) {
      next.next = 'Min 8 characters with letters and numbers';
    }
    if (!passwords.confirm || passwords.confirm !== passwords.next) next.confirm = 'Passwords do not match';
    setPasswordErrors(next);
    if (Object.keys(next).length > 0) return;

    setSavingPassword(true);
    try {
      await api.changeEmployeePassword({ currentPassword: passwords.current, newPassword: passwords.next });
      setPasswords({ current: '', next: '', confirm: '' });
      setPasswordErrors({});
      enqueueSnackbar('Password changed successfully.', { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not change your password.', { variant: 'error' });
    } finally {
      setSavingPassword(false);
    }
  };

  const updateSetting = async (patch) => {
    setSavingSettings(true);
    try {
      const updated = await api.updateEmployeeSecuritySettings(patch);
      setProfile(updated);
      enqueueSnackbar('Security settings saved.', { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not save your security settings.', { variant: 'error' });
    } finally {
      setSavingSettings(false);
    }
  };

  const onContactChanged = (updated) => {
    applyProfile(updated);
    setUser((prev) => (prev ? { ...prev, email: updated.email, mobile: updated.mobile } : prev));
    setContactChange((prev) => ({ ...prev, open: false }));
  };

  if (loading) {
    return (
      <Box className="aus-fade-in">
        <PageHeader title="My Profile" subtitle="Your personal details, security and login activity" />
        <Grid container spacing={2.5}>
          <Grid item xs={12} lg={4}>
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Skeleton variant="circular" width={88} height={88} sx={{ mx: 'auto' }} />
                <Skeleton width={160} height={30} sx={{ mx: 'auto', mt: 2 }} />
                <Skeleton width={90} height={24} sx={{ mx: 'auto', mt: 1 }} />
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} lg={8}>
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Skeleton width="60%" height={28} />
                <Skeleton width="100%" height={44} sx={{ mt: 2 }} />
                <Skeleton width="100%" height={44} />
                <Skeleton width="100%" height={44} />
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Box>
    );
  }

  const status = profile?.status;

  return (
    <Box className="aus-fade-in">
      <PageHeader
        title="My Profile"
        subtitle="Your personal details, security and login activity"
        action={
          <Button variant="contained" startIcon={<EditOutlinedIcon />} onClick={() => setTab(0)}>
            Edit profile
          </Button>
        }
      />

      {status && status !== 'ACTIVE' && (
        <Alert severity={status === 'PENDING' ? 'warning' : 'error'} sx={{ mb: 2.5, borderRadius: 3 }}>
          {status === 'PENDING'
            ? 'Your registration is awaiting administrator approval. Some actions may be limited until your account is active.'
            : `Your account is currently ${String(status).toLowerCase()}. Please contact your administrator.`}
        </Alert>
      )}

      <Grid container spacing={2.5}>
        {/* Summary card */}
        <Grid item xs={12} lg={4}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ textAlign: 'center' }}>
                <Box sx={{ position: 'relative', width: 96, mx: 'auto' }}>
                  <Avatar
                    src={profile?.profilePhotoUrl || undefined}
                    sx={{
                      width: 96,
                      height: 96,
                      bgcolor: profile?.avatarColor || brand.blue,
                      fontSize: 34,
                      fontWeight: 700,
                      mx: 'auto',
                    }}
                  >
                    {initials(profile?.fullName)}
                  </Avatar>
                  <IconButton
                    size="small"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingPhoto}
                    aria-label="Change profile photo"
                    sx={{
                      position: 'absolute',
                      bottom: -2,
                      right: -2,
                      bgcolor: brand.blue,
                      color: '#fff',
                      border: '2px solid #fff',
                      '&:hover': { bgcolor: brand.navy },
                    }}
                  >
                    <PhotoCameraIcon sx={{ fontSize: 16 }} />
                  </IconButton>
                </Box>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={onPhotoSelected}
                />
                <Typography variant="h6" fontWeight={800} sx={{ mt: 2 }}>
                  {profile?.fullName}
                </Typography>
                <Chip
                  label={profile?.designation || 'Bank Staff'}
                  size="small"
                  color="primary"
                  sx={{ mt: 1 }}
                />
                <Box sx={{ mt: 1.5 }}>
                  <StatusChip status={status} />
                </Box>
                <Stack direction="row" spacing={1} justifyContent="center" sx={{ mt: 1.5 }}>
                  <Button size="small" startIcon={<AddAPhotoOutlinedIcon />} onClick={() => fileInputRef.current?.click()} disabled={uploadingPhoto}>
                    {uploadingPhoto ? 'Saving…' : 'Upload photo'}
                  </Button>
                  {profile?.profilePhotoUrl && (
                    <Button size="small" color="error" onClick={removePhoto} disabled={uploadingPhoto}>
                      Remove
                    </Button>
                  )}
                </Stack>
              </Box>

              <Divider sx={{ my: 2.5 }} />
              <Stack spacing={1.5}>
                <InfoRow label="Employee ID" value={profile?.employeeId} />
                <InfoRow label="Email" value={profile?.email} />
                <InfoRow label="Mobile" value={profile?.mobile} />
                <InfoRow label="Member since" value={formatDate(profile?.memberSince)} />
                <InfoRow label="Last login" value={formatDateTime(profile?.lastLogin)} />
              </Stack>

              <Divider sx={{ my: 2.5 }} />
              <Stack spacing={1.5}>
                <InfoRow label="Department" value={profile?.department || 'Not assigned'} />
                <InfoRow label="Designation" value={profile?.designation || 'Not assigned'} />
              </Stack>

              <Divider sx={{ my: 2.5 }} />
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Typography variant="body2" color="text.secondary">
                  KYC status
                </Typography>
                <StatusChip status={profile?.kycStatus} />
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* Detail tabs */}
        <Grid item xs={12} lg={8}>
          <Card sx={{ height: '100%' }}>
            <Tabs
              value={tab}
              onChange={(_, value) => setTab(value)}
              variant="scrollable"
              scrollButtons="auto"
              sx={{ px: 1, borderBottom: `1px solid ${brand.border}` }}
            >
              <Tab icon={<PersonOutlineIcon fontSize="small" />} iconPosition="start" label="Personal Information" />
              <Tab icon={<SecurityIcon fontSize="small" />} iconPosition="start" label="Security" />
              <Tab icon={<HistoryIcon fontSize="small" />} iconPosition="start" label="Login activity" />
            </Tabs>

            <CardContent sx={{ p: { xs: 2.5, md: 3 } }}>
              {/* ---------------------------------- Personal -------------------------------- */}
              {tab === 0 && (
                <Box component="form" onSubmit={savePersonal} noValidate>
                  <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>
                    Personal details
                  </Typography>
                  <Grid container spacing={2.5}>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        label="Full name"
                        value={form.fullName}
                        onChange={(e) => setField('fullName', e.target.value)}
                        error={Boolean(errors.fullName)}
                        helperText={errors.fullName}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        select
                        label="Gender"
                        value={form.gender}
                        onChange={(e) => setField('gender', e.target.value)}
                      >
                        <MenuItem value="">Not specified</MenuItem>
                        {GENDERS.map((g) => (
                          <MenuItem key={g.value} value={g.value}>
                            {g.label}
                          </MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        label="Date of birth"
                        type="date"
                        value={form.dateOfBirth}
                        onChange={(e) => setField('dateOfBirth', e.target.value)}
                        InputLabelProps={{ shrink: true }}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField label="Employee ID" value={profile?.employeeId || ''} disabled helperText="Managed by your administrator" />
                    </Grid>

                    {/* Contact — sensitive, verified changes only */}
                    <Grid item xs={12}>
                      <Divider sx={{ mb: 1 }} />
                      <Typography variant="subtitle2" fontWeight={700} sx={{ mt: 1, mb: 2 }}>
                        Contact details
                      </Typography>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <Stack direction="row" spacing={1} alignItems="flex-start">
                        <TextField label="Email" value={profile?.email || ''} disabled />
                        <Button
                          variant="outlined"
                          sx={{ mt: 0.25, whiteSpace: 'nowrap' }}
                          onClick={() => setContactChange({ open: true, field: 'EMAIL' })}
                        >
                          Change
                        </Button>
                      </Stack>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <Stack direction="row" spacing={1} alignItems="flex-start">
                        <TextField label="Mobile number" value={profile?.mobile || ''} disabled />
                        <Button
                          variant="outlined"
                          sx={{ mt: 0.25, whiteSpace: 'nowrap' }}
                          onClick={() => setContactChange({ open: true, field: 'MOBILE' })}
                        >
                          Change
                        </Button>
                      </Stack>
                    </Grid>
                    <Grid item xs={12}>
                      <Alert severity="info" sx={{ borderRadius: 3 }}>
                        Changing your email or mobile number requires a one-time code verification.
                      </Alert>
                    </Grid>

                    {/* Residential address */}
                    <Grid item xs={12}>
                      <Divider sx={{ mb: 1 }} />
                      <Typography variant="subtitle2" fontWeight={700} sx={{ mt: 1, mb: 2 }}>
                        Residential address
                      </Typography>
                    </Grid>
                    <Grid item xs={12}>
                      <TextField
                        label="Address"
                        value={form.address}
                        onChange={(e) => setField('address', e.target.value)}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField label="City" value={form.city} onChange={(e) => setField('city', e.target.value)} />
                    </Grid>
                    <Grid item xs={12} sm={3}>
                      <TextField label="State" value={form.state} onChange={(e) => setField('state', e.target.value)} />
                    </Grid>
                    <Grid item xs={12} sm={3}>
                      <TextField
                        label="Postal code"
                        value={form.pinCode}
                        onChange={(e) => setField('pinCode', e.target.value)}
                        error={Boolean(errors.pinCode)}
                        helperText={errors.pinCode}
                      />
                    </Grid>

                    {/* Emergency contact */}
                    <Grid item xs={12}>
                      <Divider sx={{ mb: 1 }} />
                      <Typography variant="subtitle2" fontWeight={700} sx={{ mt: 1, mb: 2 }}>
                        Emergency contact
                      </Typography>
                    </Grid>
                    <Grid item xs={12} sm={5}>
                      <TextField
                        label="Contact name"
                        value={form.emergencyContactName}
                        onChange={(e) => setField('emergencyContactName', e.target.value)}
                      />
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <TextField
                        label="Contact number"
                        value={form.emergencyContactPhone}
                        onChange={(e) => setField('emergencyContactPhone', e.target.value)}
                        error={Boolean(errors.emergencyContactPhone)}
                        helperText={errors.emergencyContactPhone}
                      />
                    </Grid>
                    <Grid item xs={12} sm={3}>
                      <TextField
                        label="Relationship"
                        value={form.emergencyContactRelation}
                        onChange={(e) => setField('emergencyContactRelation', e.target.value)}
                      />
                    </Grid>
                  </Grid>

                  <Stack direction="row" spacing={1.5} sx={{ mt: 3 }}>
                    <Button type="submit" variant="contained" disabled={saving || !dirty}>
                      {saving ? 'Saving…' : 'Save changes'}
                    </Button>
                    <Button
                      variant="outlined"
                      disabled={saving || !dirty}
                      onClick={() => {
                        setForm(baseline);
                        setErrors({});
                      }}
                    >
                      Reset
                    </Button>
                  </Stack>
                </Box>
              )}

              {/* ---------------------------------- Security -------------------------------- */}
              {tab === 1 && (
                <Stack spacing={3}>
                  <Box component="form" onSubmit={savePassword} noValidate>
                    <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>
                      Change password
                    </Typography>
                    <Stack spacing={2.5}>
                      <TextField
                        label="Current password"
                        type={showPassword.current ? 'text' : 'password'}
                        value={passwords.current}
                        onChange={(e) => setPasswords((p) => ({ ...p, current: e.target.value }))}
                        error={Boolean(passwordErrors.current)}
                        helperText={passwordErrors.current}
                        InputProps={passwordAdornment('current')}
                      />
                      <TextField
                        label="New password"
                        type={showPassword.next ? 'text' : 'password'}
                        value={passwords.next}
                        onChange={(e) => setPasswords((p) => ({ ...p, next: e.target.value }))}
                        error={Boolean(passwordErrors.next)}
                        helperText={passwordErrors.next || 'At least 8 characters with letters and numbers'}
                        InputProps={passwordAdornment('next')}
                      />
                      <TextField
                        label="Confirm new password"
                        type={showPassword.confirm ? 'text' : 'password'}
                        value={passwords.confirm}
                        onChange={(e) => setPasswords((p) => ({ ...p, confirm: e.target.value }))}
                        error={Boolean(passwordErrors.confirm)}
                        helperText={passwordErrors.confirm}
                        InputProps={passwordAdornment('confirm')}
                      />
                    </Stack>
                    <Button type="submit" variant="contained" sx={{ mt: 2.5 }} disabled={savingPassword}>
                      {savingPassword ? 'Updating…' : 'Update password'}
                    </Button>
                  </Box>

                  <Divider />

                  <Box>
                    <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                      Account protection
                    </Typography>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={Boolean(profile?.twoFactorEnabled)}
                          disabled={savingSettings}
                          onChange={(e) => updateSetting({ twoFactorEnabled: e.target.checked })}
                        />
                      }
                      label="Enable two-factor authentication"
                    />
                    <FormControlLabel
                      control={
                        <Switch
                          checked={Boolean(profile?.loginAlertsEnabled)}
                          disabled={savingSettings}
                          onChange={(e) => updateSetting({ loginAlertsEnabled: e.target.checked })}
                        />
                      }
                      label="Login alerts by email"
                    />
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                      Two-factor authentication adds a one-time code to every sign-in. Login alerts email you whenever a new
                      session starts.
                    </Typography>
                  </Box>

                  <Divider />

                  <Box>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                      <Typography variant="subtitle2" fontWeight={700}>
                        Active sessions
                      </Typography>
                      <Button size="small" onClick={reloadSecurity}>
                        Refresh
                      </Button>
                    </Stack>
                    {activeSessions.length === 0 ? (
                      <Typography variant="body2" color="text.secondary">
                        No active sessions recorded.
                      </Typography>
                    ) : (
                      <List sx={{ py: 0 }}>
                        {activeSessions.map((session, idx) => {
                          const SessionIcon = deviceIcon(session.device);
                          return (
                            <Box key={session.id || idx}>
                              <ListItem sx={{ px: 0 }} secondaryAction={session.current ? <Chip size="small" color="success" label="This device" /> : null}>
                                <ListItemAvatar>
                                  <Avatar sx={{ bgcolor: `${brand.blue}14`, color: brand.blue, width: 40, height: 40 }}>
                                    <SessionIcon fontSize="small" />
                                  </Avatar>
                                </ListItemAvatar>
                                <ListItemText
                                  primary={<Typography variant="body2" fontWeight={600}>{session.device || 'Unknown device'}</Typography>}
                                  secondary={`${session.ipAddress || 'IP unavailable'} · signed in ${timeAgo(session.loginAt)}`}
                                />
                              </ListItem>
                              {idx < activeSessions.length - 1 && <Divider component="li" />}
                            </Box>
                          );
                        })}
                      </List>
                    )}
                  </Box>

                  <Divider />

                  <Box>
                    <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                      Registered devices
                    </Typography>
                    {registeredDevices.length === 0 ? (
                      <Typography variant="body2" color="text.secondary">
                        No devices on record yet.
                      </Typography>
                    ) : (
                      <List sx={{ py: 0 }}>
                        {registeredDevices.map((device, idx) => {
                          const DeviceIcon = deviceIcon(device.os);
                          return (
                            <Box key={device.device || idx}>
                              <ListItem sx={{ px: 0 }}>
                                <ListItemAvatar>
                                  <Avatar sx={{ bgcolor: `${brand.slate}14`, color: brand.slate, width: 40, height: 40 }}>
                                    <DeviceIcon fontSize="small" />
                                  </Avatar>
                                </ListItemAvatar>
                                <ListItemText
                                  primary={<Typography variant="body2" fontWeight={600}>{device.device || 'Unknown device'}</Typography>}
                                  secondary={`${device.browser || 'Unknown browser'} · ${device.count} sign-in${device.count > 1 ? 's' : ''} · last seen ${timeAgo(device.lastSeen)}`}
                                />
                              </ListItem>
                              {idx < registeredDevices.length - 1 && <Divider component="li" />}
                            </Box>
                          );
                        })}
                      </List>
                    )}
                  </Box>
                </Stack>
              )}

              {/* ------------------------------ Login activity ------------------------------ */}
              {tab === 2 && (
                <Box>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" fontWeight={700}>
                      Recent login activity
                    </Typography>
                    <Button size="small" onClick={reloadSecurity}>
                      Refresh
                    </Button>
                  </Stack>
                  {securityLoading ? (
                    <Stack spacing={1}>
                      <Skeleton height={44} />
                      <Skeleton height={44} />
                      <Skeleton height={44} />
                    </Stack>
                  ) : loginHistory.length === 0 ? (
                    <EmptyState
                      icon={HistoryIcon}
                      title="No login activity yet"
                      description="Sign-in sessions will appear here as soon as they are recorded."
                    />
                  ) : (
                    <Box sx={{ overflowX: 'auto' }}>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Device</TableCell>
                            <TableCell>Browser / OS</TableCell>
                            <TableCell>IP address</TableCell>
                            <TableCell align="right">When</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {loginHistory.map((row) => (
                            <TableRow key={row.id} hover>
                              <TableCell>
                                <Typography variant="body2" fontWeight={600}>
                                  {row.device || 'Unknown device'}
                                </Typography>
                              </TableCell>
                              <TableCell>
                                <Typography variant="body2" color="text.secondary">
                                  {[row.browser, row.os].filter(Boolean).join(' · ') || '—'}
                                </Typography>
                              </TableCell>
                              <TableCell>
                                <Typography variant="body2" color="text.secondary">
                                  {row.ipAddress || '—'}
                                </Typography>
                              </TableCell>
                              <TableCell align="right">
                                <Typography variant="body2">{formatDateTime(row.loginAt)}</Typography>
                                <Typography variant="caption" color="text.secondary">
                                  {timeAgo(row.loginAt)}
                                </Typography>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </Box>
                  )}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Profile actions */}
      <Box sx={{ mt: 2.5 }}>
        <SectionCard title="Profile actions" subtitle="Common self-service tasks">
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6} md={3}>
              <Button
                fullWidth
                variant="outlined"
                startIcon={<EditOutlinedIcon />}
                onClick={() => setTab(0)}
                sx={{ justifyContent: 'flex-start' }}
              >
                Edit profile
              </Button>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Button
                fullWidth
                variant="outlined"
                startIcon={<LockResetIcon />}
                onClick={() => setTab(1)}
                sx={{ justifyContent: 'flex-start' }}
              >
                Change password
              </Button>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Button
                fullWidth
                variant="outlined"
                startIcon={<HistoryIcon />}
                onClick={() => setTab(2)}
                sx={{ justifyContent: 'flex-start' }}
              >
                View login activity
              </Button>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Button
                fullWidth
                variant="outlined"
                startIcon={<BadgeOutlinedIcon />}
                onClick={() => setTab(1)}
                sx={{ justifyContent: 'flex-start' }}
              >
                Manage security settings
              </Button>
            </Grid>
          </Grid>
        </SectionCard>
      </Box>

      <ContactChangeDialog
        open={contactChange.open}
        field={contactChange.field}
        currentValue={contactChange.field === 'EMAIL' ? profile?.email : profile?.mobile}
        onClose={() => setContactChange((prev) => ({ ...prev, open: false }))}
        onDone={onContactChanged}
      />
    </Box>
  );
}
