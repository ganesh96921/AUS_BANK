import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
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
import KeyOutlinedIcon from '@mui/icons-material/KeyOutlined';
import { useSnackbar } from 'notistack';

import AuthLayout from '../../components/AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { brand } from '../../theme';

const OTP_LENGTH = 6;
const EMPTY_OTP = Array(OTP_LENGTH).fill('');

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

export default function ResetPassword() {
  const navigate = useNavigate();
  const { pending, resendCode } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const identifier = pending?.identifier || '';
  const hasSession = Boolean(pending && pending.mode === 'reset');
  const devCode = pending?.devCode;

  const [otp, setOtp] = useState(EMPTY_OTP);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [seconds, setSeconds] = useState(pending?.resendCooldownSeconds ?? 60);
  const [resendKey, setResendKey] = useState(0);
  const inputsRef = useRef([]);

  const strength = passwordStrength(password);

  useEffect(() => {
    setSeconds(pending?.resendCooldownSeconds ?? 60);
    const id = setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) {
          clearInterval(id);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [resendKey, pending?.resendCooldownSeconds]);

  const handleChange = (index, value) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    const next = [...otp];
    next[index] = digit;
    setOtp(next);
    if (digit && index < OTP_LENGTH - 1) inputsRef.current[index + 1]?.focus();
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) inputsRef.current[index - 1]?.focus();
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH).split('');
    if (!digits.length) return;
    const next = [...EMPTY_OTP];
    digits.forEach((d, i) => {
      next[i] = d;
    });
    setOtp(next);
    inputsRef.current[Math.min(digits.length, OTP_LENGTH - 1)]?.focus();
  };

  const resend = async () => {
    setResending(true);
    setError('');
    try {
      const res = await resendCode();
      enqueueSnackbar(res?.message || 'A new reset code has been sent.', { variant: 'success' });
      setOtp(EMPTY_OTP);
      setResendKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setResending(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    const code = otp.join('');
    if (code.length !== OTP_LENGTH) {
      setError('Enter the 6-digit reset code.');
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError('Password must be at least 8 characters with one letter and one number.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.resetPassword({ identifier, code, password });
      enqueueSnackbar(res?.message || 'Password updated. Please sign in.', { variant: 'success' });
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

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
            <KeyOutlinedIcon />
          </Box>
          <Typography variant="h5" fontWeight={800}>
            Set a new password
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>
            Enter the 6-digit reset code sent to <strong>{identifier || 'your registered email'}</strong> and choose a
            new password.
          </Typography>

          {!hasSession ? (
            <Stack spacing={2}>
              <Alert severity="warning" sx={{ borderRadius: 2 }}>
                Your reset session has expired. Please request a new reset code.
              </Alert>
              <Button variant="contained" size="large" onClick={() => navigate('/forgot-password')} sx={{ py: 1.25 }}>
                Request a new code
              </Button>
            </Stack>
          ) : (
            <Box component="form" onSubmit={submit} noValidate>
              <Stack spacing={2}>
                {error && (
                  <Alert severity="error" sx={{ borderRadius: 2 }}>
                    {error}
                  </Alert>
                )}

                {devCode && (
                  <Alert
                    severity="info"
                    sx={{
                      borderRadius: 2,
                      '& .MuiAlert-message': { width: '100%' },
                    }}
                  >
                    <Typography variant="body2" fontWeight={700} sx={{ mb: 0.5 }}>
                      We couldn't deliver the email, so here is your reset code:
                    </Typography>
                    <Box
                      sx={{
                        textAlign: 'center',
                        py: 1.25,
                        bgcolor: `${brand.blue}0D`,
                        borderRadius: 2,
                        border: `1px solid ${brand.blue}33`,
                      }}
                    >
                      <Typography variant="h5" fontWeight={800} sx={{ letterSpacing: '0.35em', color: brand.navy }}>
                        {devCode}
                      </Typography>
                    </Box>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                      For demo use only — in production this code is sent by email.
                    </Typography>
                  </Alert>
                )}

                <Box>
                  <Typography variant="caption" fontWeight={700} color="text.secondary">
                    ENTER THE 6-DIGIT RESET CODE
                  </Typography>
                  <Stack direction="row" spacing={1} justifyContent="space-between" sx={{ mt: 1 }}>
                    {otp.map((digit, index) => (
                      <TextField
                        key={index}
                        value={digit}
                        fullWidth={false}
                        autoFocus={index === 0}
                        inputRef={(el) => {
                          inputsRef.current[index] = el;
                        }}
                        onChange={(e) => handleChange(index, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(index, e)}
                        onPaste={handlePaste}
                        inputProps={{
                          maxLength: 1,
                          inputMode: 'numeric',
                          'aria-label': `Reset code digit ${index + 1}`,
                          style: { textAlign: 'center', fontSize: 20, fontWeight: 700 },
                        }}
                        sx={{ width: 48 }}
                      />
                    ))}
                  </Stack>
                </Box>

                <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                  {seconds > 0 ? (
                    <Typography variant="body2" color="text.secondary">
                      Resend code in 0:{String(seconds).padStart(2, '0')}
                    </Typography>
                  ) : (
                    <Button size="small" onClick={resend} disabled={resending}>
                      {resending ? 'Sending…' : 'Resend code'}
                    </Button>
                  )}
                </Box>

                <TextField
                  label="New password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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

                {password && (
                  <Box>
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

                <TextField
                  label="Confirm password"
                  type={showConfirm ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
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

                <Button type="submit" variant="contained" size="large" disabled={loading} sx={{ py: 1.25 }}>
                  {loading ? 'Please wait…' : 'Reset password'}
                </Button>
                <Button
                  variant="text"
                  disabled={loading}
                  onClick={() => navigate('/forgot-password')}
                >
                  Use a different email
                </Button>
              </Stack>
            </Box>
          )}

          <Typography variant="body2" color="text.secondary" align="center" sx={{ mt: 3 }}>
            <Link component={RouterLink} to="/login" fontWeight={700}>
              Back to sign in
            </Link>
          </Typography>
        </CardContent>
      </Card>

      <Typography variant="caption" color="text.secondary" align="center" sx={{ display: 'block', mt: 2.5 }}>
        Passwords are stored using strong one-way hashing. We never store them in plain text.
      </Typography>
    </AuthLayout>
  );
}
