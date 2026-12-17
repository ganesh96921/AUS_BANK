import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Link,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import MarkEmailReadOutlinedIcon from '@mui/icons-material/MarkEmailReadOutlined';
import { useSnackbar } from 'notistack';

import AuthLayout from '../../components/AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { brand } from '../../theme';

const OTP_LENGTH = 6;
const EMPTY_OTP = Array(OTP_LENGTH).fill('');

const PURPOSE_LABELS = {
  LOGIN: 'verify your sign in',
  REGISTER: 'verify your new account',
  PASSWORD_RESET: 'reset your password',
};

export default function VerifyOTP() {
  const navigate = useNavigate();
  const { pending, completeLogin, resendCode } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const [otp, setOtp] = useState(EMPTY_OTP);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [seconds, setSeconds] = useState(pending?.resendCooldownSeconds ?? 60);
  const [resendKey, setResendKey] = useState(0);
  const inputsRef = useRef([]);
  const lastAutoRef = useRef('');

  const hasSession = Boolean(pending);
  const maskedEmail = pending?.maskedEmail || pending?.identifier || 'your registered email';
  const purposeLabel = PURPOSE_LABELS[pending?.purpose] || 'continue';
  const devCode = pending?.devCode;

  // Countdown timer for the resend action; restarts whenever resendKey changes.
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

  const verify = async () => {
    const code = otp.join('');
    if (code.length !== OTP_LENGTH) {
      setError('Please enter all 6 digits.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const user = await completeLogin({ code });
      enqueueSnackbar('Verified. Welcome to AUS BANK.', { variant: 'success' });
      navigate('/login-success', { replace: true, state: { role: user.role } });
    } catch (err) {
      setError(err.message);
      setOtp(EMPTY_OTP);
      inputsRef.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  // Auto-submit once all six digits are present (guarded against repeats).
  useEffect(() => {
    const code = otp.join('');
    if (hasSession && code.length === OTP_LENGTH && code !== lastAutoRef.current) {
      lastAutoRef.current = code;
      verify();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otp, hasSession]);

  const handleChange = (index, value) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    const next = [...otp];
    next[index] = digit;
    setOtp(next);
    if (digit && index < OTP_LENGTH - 1) inputsRef.current[index + 1]?.focus();
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) inputsRef.current[index - 1]?.focus();
    if (e.key === 'ArrowLeft' && index > 0) inputsRef.current[index - 1]?.focus();
    if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) inputsRef.current[index + 1]?.focus();
  };

  // Distribute a pasted 6-digit code across the boxes.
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
      enqueueSnackbar(res?.message || 'A new code has been sent.', { variant: 'success' });
      setOtp(EMPTY_OTP);
      setResendKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setResending(false);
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
            <MarkEmailReadOutlinedIcon />
          </Box>
          <Typography variant="h5" fontWeight={800}>
            Check your email
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>
            Enter the 6-digit code we sent to <strong>{maskedEmail}</strong> to {purposeLabel}.
          </Typography>

          {!hasSession ? (
            <Stack spacing={2}>
              <Alert severity="warning" sx={{ borderRadius: 2 }}>
                Your verification session has expired. Please sign in again to receive a new code.
              </Alert>
              <Button variant="contained" size="large" onClick={() => navigate('/login')} sx={{ py: 1.25 }}>
                Back to sign in
              </Button>
            </Stack>
          ) : (
            <>
              {error && (
                <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
                  {error}
                </Alert>
              )}

              {devCode && (
                <Alert
                  severity="info"
                  sx={{
                    mb: 2,
                    borderRadius: 2,
                    '& .MuiAlert-message': { width: '100%' },
                  }}
                >
                  <Typography variant="body2" fontWeight={700} sx={{ mb: 0.5 }}>
                    We couldn't deliver the email, so here is your verification code:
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
                    <Typography
                      variant="h5"
                      fontWeight={800}
                      sx={{ letterSpacing: '0.35em', color: brand.navy }}
                    >
                      {devCode}
                    </Typography>
                  </Box>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                    For demo use only — in production this code is sent by email.
                  </Typography>
                </Alert>
              )}

              <Stack direction="row" spacing={1} justifyContent="space-between" sx={{ mb: 2 }}>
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
                      'aria-label': `Digit ${index + 1}`,
                      style: { textAlign: 'center', fontSize: 20, fontWeight: 700 },
                    }}
                    sx={{ width: 48 }}
                  />
                ))}
              </Stack>

              <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', mb: 2 }}>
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

              <Button
                variant="contained"
                size="large"
                fullWidth
                disabled={loading}
                onClick={verify}
                sx={{ py: 1.25 }}
              >
                {loading ? 'Please wait…' : 'Verify & continue'}
              </Button>
            </>
          )}

          <Typography variant="body2" color="text.secondary" align="center" sx={{ mt: 3 }}>
            <Link component={RouterLink} to="/login" fontWeight={700}>
              Back to sign in
            </Link>
          </Typography>
        </CardContent>
      </Card>

      <Typography variant="caption" color="text.secondary" align="center" sx={{ display: 'block', mt: 2.5 }}>
        The code expires in 5 minutes. Never share it with anyone.
      </Typography>
    </AuthLayout>
  );
}
