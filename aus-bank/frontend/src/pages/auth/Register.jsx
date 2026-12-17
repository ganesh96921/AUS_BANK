import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Divider,
  FormControlLabel,
  IconButton,
  InputAdornment,
  LinearProgress,
  Link,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import { useSnackbar } from 'notistack';

import AuthLayout from '../../components/AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { accountTypes } from '../../config/accountTypes';
import { brand } from '../../theme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_RE = /^\d{10}$/;

/** Roles that self-register with an administrator-issued referral code and await approval. */
const STAFF_TYPES = ['EMPLOYEE', 'ADMIN'];

/** Deposit products that can be opened alongside a new customer account. */
const PRODUCT_OPTIONS = [
  { value: 'SAVINGS', label: 'Savings Account', description: 'Everyday banking that earns interest.' },
  { value: 'CURRENT', label: 'Current Account', description: 'Built for businesses and frequent payments.' },
  { value: 'SALARY', label: 'Salary Account', description: 'Zero-balance account for salaried employees.' },
];

const emptyForm = {
  fullName: '',
  email: '',
  mobile: '',
  password: '',
  confirmPassword: '',
  accountType: 'CUSTOMER',
  accountProduct: 'SAVINGS',
  referralCode: '',
  terms: false,
};

/** Field-level validation for the registration form. */
function validate(form) {
  const errors = {};
  if (!form.fullName.trim()) errors.fullName = 'Full name is required.';

  if (!form.email.trim()) errors.email = 'Email is required.';
  else if (!EMAIL_RE.test(form.email.trim())) errors.email = 'Enter a valid email address.';

  if (!form.mobile.trim()) errors.mobile = 'Mobile number is required.';
  else if (!MOBILE_RE.test(form.mobile.trim())) errors.mobile = 'Mobile number must be exactly 10 digits.';

  if (!form.password) errors.password = 'Password is required.';
  else if (form.password.length < 8) errors.password = 'Password must be at least 8 characters.';
  else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password))
    errors.password = 'Include at least one letter and one number.';

  if (!form.confirmPassword) errors.confirmPassword = 'Please confirm your password.';
  else if (form.confirmPassword !== form.password) errors.confirmPassword = 'Passwords do not match.';

  if (!form.accountType) errors.accountType = 'Select an account type.';
  if (form.accountType === 'CUSTOMER' && !form.accountProduct)
    errors.accountProduct = 'Select an account product.';
  if (STAFF_TYPES.includes(form.accountType) && !form.referralCode.trim())
    errors.referralCode = 'A referral code issued by an administrator is required.';

  if (!form.terms) errors.terms = 'You must accept the Terms & Conditions.';

  return errors;
}

/** Maps password entropy onto a 0-100 bar with a qualitative label. */
function passwordStrength(pw) {
  if (!pw) return { label: '', value: 0, color: brand.border };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 2) return { label: 'Weak', value: 33, color: brand.red };
  if (score <= 4) return { label: 'Good', value: 66, color: brand.gold };
  return { label: 'Strong', value: 100, color: brand.green };
}

/** A single-select, checkbox-style option card. */
function OptionCard({ label, description, accent = brand.blue, selected, onSelect }) {
  return (
    <Box
      onClick={onSelect}
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 1,
        p: 1.25,
        borderRadius: 2,
        cursor: 'pointer',
        border: '1px solid',
        borderColor: selected ? accent : brand.border,
        bgcolor: selected ? `${accent}0D` : 'transparent',
        transition: 'border-color .15s ease, background-color .15s ease',
        '&:hover': { borderColor: accent },
      }}
    >
      <Checkbox size="small" checked={selected} onChange={onSelect} sx={{ p: 0.5, color: accent }} />
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" fontWeight={700}>
          {label}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {description}
        </Typography>
      </Box>
    </Box>
  );
}

export default function Register() {
  const navigate = useNavigate();
  const { beginRegister } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pendingApproval, setPendingApproval] = useState(null);

  const strength = passwordStrength(form.password);

  const setField = (key) => (e) => {
    const value = key === 'terms' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  // Keep the mobile field numeric and capped at 10 digits.
  const setMobile = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
    setForm((f) => ({ ...f, mobile: digits }));
    setErrors((prev) => ({ ...prev, mobile: undefined }));
  };

  const selectType = (role) => {
    setForm((f) => ({ ...f, accountType: role }));
    setErrors((prev) => ({ ...prev, accountType: undefined }));
  };

  const selectProduct = (product) => {
    setForm((f) => ({ ...f, accountProduct: product }));
    setErrors((prev) => ({ ...prev, accountProduct: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    setLoading(true);
    setError('');
    try {
      const res = await beginRegister({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        mobile: form.mobile.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
        accountType: form.accountType,
        accountProduct: form.accountProduct,
        referralCode: form.referralCode.trim(),
      });
      if (res.pendingApproval) {
        setPendingApproval(res);
        enqueueSnackbar(res.message || 'Registration submitted for approval.', { variant: 'info' });
        return;
      }
      enqueueSnackbar(res.message || 'Account created. A verification code has been sent.', { variant: 'success' });
      navigate('/verify-otp');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (pendingApproval) {
    return (
      <AuthLayout>
        <Box sx={{ display: { xs: 'flex', lg: 'none' }, alignItems: 'center', gap: 1.5, mb: 3 }}>
          <Box sx={{ width: 40, height: 40, borderRadius: 2, bgcolor: brand.navy, display: 'grid', placeItems: 'center' }}>
            <AccountBalanceIcon sx={{ color: brand.gold, fontSize: 22 }} />
          </Box>
          <Typography variant="h6" fontWeight={800}>
            AUS BANK
          </Typography>
        </Box>

        <Card>
          <CardContent sx={{ p: { xs: 2.5, sm: 3.5 } }}>
            <Box
              sx={{
                width: 52,
                height: 52,
                borderRadius: 2.5,
                display: 'grid',
                placeItems: 'center',
                bgcolor: brand.blueSoft,
                color: brand.blue,
                mb: 2,
              }}
            >
              <HourglassEmptyIcon />
            </Box>
            <Typography variant="h5" fontWeight={800}>
              Awaiting approval
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2.5 }}>
              Your {pendingApproval.accountType === 'EMPLOYEE' ? 'employee' : 'administrator'} registration has been
              received.
            </Typography>

            <Alert severity="info" sx={{ borderRadius: 2, mb: 2.5 }}>
              {pendingApproval.message ||
                'A bank administrator will review your request; you will be able to sign in once it is approved.'}
            </Alert>

            <Stack
              direction="row"
              justifyContent="space-between"
              sx={{ px: 2, py: 1.5, borderRadius: 2, bgcolor: brand.canvas, mb: 3 }}
            >
              <Typography variant="caption" color="text.secondary">
                Request ID
              </Typography>
              <Typography variant="caption" fontWeight={700} sx={{ fontFamily: 'monospace' }}>
                {pendingApproval.customerId || '—'}
              </Typography>
            </Stack>

            <Button
              variant="contained"
              size="large"
              fullWidth
              sx={{ py: 1.25 }}
              onClick={() =>
                navigate(pendingApproval.accountType === 'EMPLOYEE' ? '/login/employee' : '/login/admin')
              }
            >
              Back to {pendingApproval.accountType === 'EMPLOYEE' ? 'employee' : 'administrator'} sign in
            </Button>
          </CardContent>
        </Card>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <Box sx={{ display: { xs: 'flex', lg: 'none' }, alignItems: 'center', gap: 1.5, mb: 3 }}>
        <Box sx={{ width: 40, height: 40, borderRadius: 2, bgcolor: brand.navy, display: 'grid', placeItems: 'center' }}>
          <AccountBalanceIcon sx={{ color: brand.gold, fontSize: 22 }} />
        </Box>
        <Typography variant="h6" fontWeight={800}>
          AUS BANK
        </Typography>
      </Box>

      <Card>
        <CardContent sx={{ p: { xs: 2.5, sm: 3.5 } }}>
          <Typography variant="h5" fontWeight={800}>
            Open your AUS BANK account
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>
            Set up secure digital banking in about 2 minutes.
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
              {error}
            </Alert>
          )}

          <Box component="form" onSubmit={submit} noValidate>
            <Stack spacing={2}>
              <TextField
                label="Full name"
                value={form.fullName}
                onChange={setField('fullName')}
                error={Boolean(errors.fullName)}
                helperText={errors.fullName}
                autoComplete="name"
              />
              <TextField
                label="Email address"
                type="email"
                value={form.email}
                onChange={setField('email')}
                error={Boolean(errors.email)}
                helperText={errors.email}
                autoComplete="email"
              />
              <TextField
                label="Mobile number"
                value={form.mobile}
                onChange={setMobile}
                error={Boolean(errors.mobile)}
                helperText={errors.mobile || '10-digit mobile number'}
                inputProps={{ inputMode: 'numeric', maxLength: 10 }}
                autoComplete="tel"
              />

              <Divider />

              <Box>
                <Typography variant="subtitle2" fontWeight={700}>
                  Account type
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Choose the access level you are registering for.
                </Typography>
                <Stack spacing={1} sx={{ mt: 1 }}>
                  {accountTypes.map((type) => (
                    <OptionCard
                      key={type.role}
                      label={type.label}
                      description={type.tagline}
                      accent={type.accent}
                      selected={form.accountType === type.role}
                      onSelect={() => selectType(type.role)}
                    />
                  ))}
                </Stack>
                {errors.accountType && (
                  <Typography variant="caption" color="error" sx={{ display: 'block', mt: 0.5 }}>
                    {errors.accountType}
                  </Typography>
                )}
              </Box>

              {form.accountType === 'CUSTOMER' && (
                <Box>
                  <Typography variant="subtitle2" fontWeight={700}>
                    Account product
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Pick the deposit account to open with your customer profile.
                  </Typography>
                  <Stack spacing={1} sx={{ mt: 1 }}>
                    {PRODUCT_OPTIONS.map((product) => (
                      <OptionCard
                        key={product.value}
                        label={product.label}
                        description={product.description}
                        selected={form.accountProduct === product.value}
                        onSelect={() => selectProduct(product.value)}
                      />
                    ))}
                  </Stack>
                  {errors.accountProduct && (
                    <Typography variant="caption" color="error" sx={{ display: 'block', mt: 0.5 }}>
                      {errors.accountProduct}
                    </Typography>
                  )}
                </Box>
              )}

              {STAFF_TYPES.includes(form.accountType) && (
                <Box>
                  <TextField
                    label="Referral code"
                    value={form.referralCode}
                    onChange={setField('referralCode')}
                    error={Boolean(errors.referralCode)}
                    helperText={
                      errors.referralCode || 'Enter the invitation code issued by an administrator.'
                    }
                    placeholder="AUS-ADM-000000"
                    inputProps={{ style: { fontFamily: 'monospace', letterSpacing: '0.05em' } }}
                  />
                  <Alert severity="info" sx={{ mt: 1, borderRadius: 2 }}>
                    {form.accountType === 'EMPLOYEE' ? 'Employee' : 'Administrator'} registrations require approval.
                    After you submit, a bank administrator will review your request and grant access.
                  </Alert>
                </Box>
              )}

              <Divider />

              <Box>
                <TextField
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={setField('password')}
                  error={Boolean(errors.password)}
                  helperText={errors.password}
                  autoComplete="new-password"
                  InputProps={{
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton edge="end" size="small" onClick={() => setShowPassword((s) => !s)}>
                          {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                        </IconButton>
                      </InputAdornment>
                    ),
                  }}
                />
                {form.password && (
                  <Box sx={{ mt: 1 }}>
                    <LinearProgress
                      variant="determinate"
                      value={strength.value}
                      sx={{
                        height: 6,
                        borderRadius: 3,
                        bgcolor: brand.border,
                        '& .MuiLinearProgress-bar': { backgroundColor: strength.color },
                      }}
                    />
                    <Typography variant="caption" sx={{ color: strength.color, fontWeight: 700 }}>
                      {strength.label} password
                    </Typography>
                  </Box>
                )}
              </Box>

              <TextField
                label="Confirm password"
                type={showConfirm ? 'text' : 'password'}
                value={form.confirmPassword}
                onChange={setField('confirmPassword')}
                error={Boolean(errors.confirmPassword)}
                helperText={errors.confirmPassword}
                autoComplete="new-password"
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton edge="end" size="small" onClick={() => setShowConfirm((s) => !s)}>
                        {showConfirm ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />

              <Box>
                <FormControlLabel
                  control={<Checkbox size="small" checked={form.terms} onChange={setField('terms')} />}
                  label={
                    <Typography variant="body2">
                      I agree to the Terms &amp; Conditions and Privacy Policy.
                    </Typography>
                  }
                />
                {errors.terms && (
                  <Typography variant="caption" color="error" sx={{ display: 'block', ml: 4 }}>
                    {errors.terms}
                  </Typography>
                )}
              </Box>

              <Button type="submit" variant="contained" size="large" disabled={loading} sx={{ py: 1.25 }}>
                {loading ? 'Please wait…' : 'Create account'}
              </Button>
            </Stack>
          </Box>

          <Typography variant="body2" color="text.secondary" align="center" sx={{ mt: 3 }}>
            Already have an account?{' '}
            <Link component={RouterLink} to="/login" fontWeight={700}>
              Sign in
            </Link>
          </Typography>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
