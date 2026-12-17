import { useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  MenuItem,
  Radio,
  RadioGroup,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { useSnackbar } from 'notistack';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import SecurityIcon from '@mui/icons-material/Security';
import TuneIcon from '@mui/icons-material/Tune';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import ComputerIcon from '@mui/icons-material/Computer';
import PhoneIphoneIcon from '@mui/icons-material/PhoneIphone';
import DevicesIcon from '@mui/icons-material/Devices';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';

import PageHeader from '../../components/PageHeader';
import StatusChip from '../../components/StatusChip';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatDate, formatDateTime, initials, timeAgo } from '../../utils/format';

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

const emptyPersonal = {
  fullName: '',
  email: '',
  mobile: '',
  dob: '',
  address: '',
  city: '',
  state: '',
  pin: '',
};

/** Maps the API profile shape onto the fields used by the personal-details form. */
const toForm = (profile) => ({
  fullName: profile?.fullName || '',
  email: profile?.email || '',
  mobile: profile?.mobile || '',
  dob: profile?.dateOfBirth || '',
  address: profile?.address || '',
  city: profile?.city || '',
  state: profile?.state || '',
  pin: profile?.pinCode || '',
});

const trustedDevices = [
  { id: 'D-1', name: 'Chrome on Windows 11', meta: 'Bengaluru, India', icon: ComputerIcon, lastActive: new Date(Date.now() - 1000 * 60 * 8).toISOString() },
  { id: 'D-2', name: 'AUS BANK App on iPhone 14', meta: 'Bengaluru, India', icon: PhoneIphoneIcon, lastActive: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString() },
  { id: 'D-3', name: 'Safari on MacBook Air', meta: 'Mumbai, India', icon: DevicesIcon, lastActive: new Date(Date.now() - 1000 * 60 * 60 * 24 * 9).toISOString() },
];

export default function Profile() {
  const { user, setUser } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const [tab, setTab] = useState(0);
  const [personal, setPersonal] = useState(emptyPersonal);
  const [baseline, setBaseline] = useState(emptyPersonal);
  const [personalErrors, setPersonalErrors] = useState({});
  const [savingPersonal, setSavingPersonal] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .getProfile()
      .then((profile) => {
        if (!active) return;
        const form = toForm(profile);
        setPersonal(form);
        setBaseline(form);
      })
      .catch((err) => active && enqueueSnackbar(err.message || 'Could not load your profile.', { variant: 'error' }));
    return () => {
      active = false;
    };
  }, [enqueueSnackbar]);

  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });
  const [showPassword, setShowPassword] = useState({ current: false, next: false, confirm: false });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [twoFactor, setTwoFactor] = useState(true);
  const [loginAlerts, setLoginAlerts] = useState(true);
  const [devices, setDevices] = useState(trustedDevices);

  const [preferences, setPreferences] = useState({
    language: 'en',
    currency: 'INR',
    statementAlerts: true,
    theme: 'system',
  });

  const setPersonalField = (field, value) => setPersonal((prev) => ({ ...prev, [field]: value }));

  const savePersonal = async (e) => {
    e.preventDefault();
    const errors = {};
    if (!personal.fullName.trim()) errors.fullName = 'Full name is required';
    if (!/^\S+@\S+\.\S+$/.test(personal.email)) errors.email = 'Enter a valid email address';
    if (String(personal.mobile).replace(/\D/g, '').length < 10) errors.mobile = 'Enter a valid mobile number';
    if (personal.pin && !/^\d{6}$/.test(personal.pin)) errors.pin = 'PIN code must be 6 digits';
    setPersonalErrors(errors);
    if (Object.keys(errors).length > 0) {
      enqueueSnackbar('Please fix the highlighted fields.', { variant: 'warning' });
      return;
    }
    setSavingPersonal(true);
    try {
      const updated = await api.updateProfile({
        fullName: personal.fullName.trim(),
        email: personal.email.trim(),
        mobile: personal.mobile.trim(),
        dateOfBirth: personal.dob,
        address: personal.address,
        city: personal.city,
        state: personal.state,
        pinCode: personal.pin,
      });
      const form = toForm(updated);
      setPersonal(form);
      setBaseline(form);
      setUser((prev) => (prev ? { ...prev, ...updated } : prev));
      enqueueSnackbar('Profile updated', { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not update your profile.', { variant: 'error' });
    } finally {
      setSavingPersonal(false);
    }
  };

  const validatePasswords = () => {
    const errors = {};
    if (!passwords.current) errors.current = 'Enter your current password';
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(passwords.next)) {
      errors.next = 'Min 8 characters with letters and numbers';
    }
    if (!passwords.confirm || passwords.confirm !== passwords.next) {
      errors.confirm = 'Passwords do not match';
    }
    return errors;
  };

  const savePassword = (e) => {
    e.preventDefault();
    const errors = validatePasswords();
    setPasswordErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setPasswords({ current: '', next: '', confirm: '' });
    setPasswordErrors({});
    enqueueSnackbar('Password changed', { variant: 'success' });
  };

  const removeDevice = (device) => {
    setDevices((prev) => prev.filter((d) => d.id !== device.id));
    enqueueSnackbar(`${device.name} removed from trusted devices`, { variant: 'info' });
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

  return (
    <Box className="aus-fade-in">
      <PageHeader title="My Profile" subtitle="Manage your personal details and security" />

      <Grid container spacing={2.5}>
        {/* Profile summary */}
        <Grid item xs={12} lg={4}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ textAlign: 'center' }}>
                <Avatar
                  sx={{
                    width: 88,
                    height: 88,
                    bgcolor: user?.avatarColor || brand.blue,
                    fontSize: 32,
                    fontWeight: 700,
                    mx: 'auto',
                  }}
                >
                  {initials(user?.fullName)}
                </Avatar>
                <Typography variant="h6" fontWeight={800} sx={{ mt: 2 }}>
                  {user?.fullName}
                </Typography>
                <Chip label="Customer" size="small" color="primary" sx={{ mt: 1 }} />
              </Box>

              <Divider sx={{ my: 2.5 }} />
              <Stack spacing={1.5}>
                <InfoRow label="Customer ID" value={user?.customerId} />
                <InfoRow label="Email" value={user?.email} />
                <InfoRow label="Mobile" value={user?.mobile} />
                <InfoRow label="Member since" value={formatDate(user?.createdAt)} />
                <InfoRow label="Last login" value={formatDateTime(user?.lastLogin)} />
              </Stack>

              <Divider sx={{ my: 2.5 }} />
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Typography variant="body2" color="text.secondary">
                  KYC status
                </Typography>
                <StatusChip status={user?.kycStatus} />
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
              <Tab icon={<PersonOutlineIcon fontSize="small" />} iconPosition="start" label="Personal details" />
              <Tab icon={<SecurityIcon fontSize="small" />} iconPosition="start" label="Security" />
              <Tab icon={<TuneIcon fontSize="small" />} iconPosition="start" label="Preferences" />
            </Tabs>

            <CardContent sx={{ p: { xs: 2.5, md: 3 } }}>
              {/* Personal details */}
              {tab === 0 && (
                <Box component="form" onSubmit={savePersonal} noValidate>
                  <Grid container spacing={2.5}>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        label="Full name"
                        value={personal.fullName}
                        onChange={(e) => setPersonalField('fullName', e.target.value)}
                        error={Boolean(personalErrors.fullName)}
                        helperText={personalErrors.fullName}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        label="Email"
                        type="email"
                        value={personal.email}
                        onChange={(e) => setPersonalField('email', e.target.value)}
                        error={Boolean(personalErrors.email)}
                        helperText={personalErrors.email}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        label="Mobile"
                        value={personal.mobile}
                        onChange={(e) => setPersonalField('mobile', e.target.value)}
                        error={Boolean(personalErrors.mobile)}
                        helperText={personalErrors.mobile}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        label="Date of birth"
                        type="date"
                        value={personal.dob}
                        onChange={(e) => setPersonalField('dob', e.target.value)}
                        InputLabelProps={{ shrink: true }}
                      />
                    </Grid>
                    <Grid item xs={12}>
                      <TextField
                        label="Address line"
                        value={personal.address}
                        onChange={(e) => setPersonalField('address', e.target.value)}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField label="City" value={personal.city} onChange={(e) => setPersonalField('city', e.target.value)} />
                    </Grid>
                    <Grid item xs={12} sm={3}>
                      <TextField label="State" value={personal.state} onChange={(e) => setPersonalField('state', e.target.value)} />
                    </Grid>
                    <Grid item xs={12} sm={3}>
                      <TextField
                        label="PIN code"
                        value={personal.pin}
                        onChange={(e) => setPersonalField('pin', e.target.value)}
                        error={Boolean(personalErrors.pin)}
                        helperText={personalErrors.pin}
                      />
                    </Grid>
                  </Grid>
                  <Stack direction="row" spacing={1.5} sx={{ mt: 3 }}>
                    <Button type="submit" variant="contained" disabled={savingPersonal}>
                      Save changes
                    </Button>
                    <Button variant="outlined" disabled={savingPersonal} onClick={() => { setPersonal(baseline); setPersonalErrors({}); }}>
                      Reset
                    </Button>
                  </Stack>
                </Box>
              )}

              {/* Security */}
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
                    <Button type="submit" variant="contained" sx={{ mt: 2.5 }}>
                      Update password
                    </Button>
                  </Box>

                  <Divider />

                  <Box>
                    <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                      Account protection
                    </Typography>
                    <FormControlLabel
                      control={<Switch checked={twoFactor} onChange={(e) => setTwoFactor(e.target.checked)} />}
                      label="Enable two-factor authentication"
                    />
                    <FormControlLabel
                      control={<Switch checked={loginAlerts} onChange={(e) => setLoginAlerts(e.target.checked)} />}
                      label="Login alerts by email / SMS"
                    />
                  </Box>

                  <Divider />

                  <Box>
                    <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                      Trusted devices
                    </Typography>
                    <List sx={{ py: 0 }}>
                      {devices.map((device, idx) => {
                        const DeviceIcon = device.icon;
                        return (
                          <Box key={device.id}>
                            <ListItem
                              sx={{ px: 0 }}
                              secondaryAction={
                                <Button size="small" color="error" startIcon={<DeleteOutlineIcon />} onClick={() => removeDevice(device)}>
                                  Remove
                                </Button>
                              }
                            >
                              <ListItemAvatar>
                                <Avatar sx={{ bgcolor: `${brand.blue}14`, color: brand.blue, width: 40, height: 40 }}>
                                  <DeviceIcon fontSize="small" />
                                </Avatar>
                              </ListItemAvatar>
                              <ListItemText
                                primary={<Typography variant="body2" fontWeight={600}>{device.name}</Typography>}
                                secondary={`${device.meta} · active ${timeAgo(device.lastActive)}`}
                              />
                            </ListItem>
                            {idx < devices.length - 1 && <Divider component="li" />}
                          </Box>
                        );
                      })}
                      {devices.length === 0 && (
                        <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                          No trusted devices on record.
                        </Typography>
                      )}
                    </List>
                  </Box>
                </Stack>
              )}

              {/* Preferences */}
              {tab === 2 && (
                <Stack spacing={3}>
                  <Grid container spacing={2.5}>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        select
                        label="Language"
                        value={preferences.language}
                        onChange={(e) => setPreferences((p) => ({ ...p, language: e.target.value }))}
                      >
                        <MenuItem value="en">English</MenuItem>
                        <MenuItem value="hi">Hindi</MenuItem>
                        <MenuItem value="kn">Kannada</MenuItem>
                      </TextField>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        select
                        label="Currency"
                        value={preferences.currency}
                        onChange={(e) => setPreferences((p) => ({ ...p, currency: e.target.value }))}
                      >
                        <MenuItem value="INR">INR — Indian Rupee</MenuItem>
                        <MenuItem value="USD">USD — US Dollar</MenuItem>
                        <MenuItem value="EUR">EUR — Euro</MenuItem>
                      </TextField>
                    </Grid>
                  </Grid>

                  <Divider />

                  <FormControlLabel
                    control={
                      <Switch
                        checked={preferences.statementAlerts}
                        onChange={(e) => setPreferences((p) => ({ ...p, statementAlerts: e.target.checked }))}
                      />
                    }
                    label="Email me monthly statement notifications"
                  />

                  <Divider />

                  <FormControl>
                    <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                      Theme preference
                    </Typography>
                    <RadioGroup
                      value={preferences.theme}
                      onChange={(e) => setPreferences((p) => ({ ...p, theme: e.target.value }))}
                    >
                      <FormControlLabel value="light" control={<Radio />} label="Light" />
                      <FormControlLabel value="dark" control={<Radio />} label="Dark" />
                      <FormControlLabel value="system" control={<Radio />} label="System" />
                    </RadioGroup>
                  </FormControl>

                  <Alert severity="info" sx={{ borderRadius: 3 }}>
                    Preferences are saved for this session only in the demo environment.
                  </Alert>

                  <Box>
                    <Button
                      variant="contained"
                      onClick={() => enqueueSnackbar('Preferences saved', { variant: 'success' })}
                    >
                      Save preferences
                    </Button>
                  </Box>
                </Stack>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
