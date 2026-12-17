import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Card, CardContent, Link, Stack, TextField, Typography } from '@mui/material';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import LockResetIcon from '@mui/icons-material/LockReset';
import { useSnackbar } from 'notistack';

import AuthLayout from '../../components/AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { brand } from '../../theme';

/**
 * Forgot-password step 1: collect the registered email and request a reset code.
 * The response is intentionally generic so it never reveals whether the address
 * is registered.
 */
export default function ForgotPassword() {
  const navigate = useNavigate();
  const { beginReset } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const [identifier, setIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!identifier.trim()) {
      setError('Enter your registered email address.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await beginReset(identifier.trim());
      enqueueSnackbar(res.message || 'If an account exists, a reset code has been sent.', { variant: 'success' });
      navigate('/reset-password');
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
            <LockResetIcon />
          </Box>
          <Typography variant="h5" fontWeight={800}>
            Forgot your password?
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>
            Enter your registered email address and we&apos;ll send a 6-digit reset code.
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
              {error}
            </Alert>
          )}

          <Box component="form" onSubmit={submit} noValidate>
            <Stack spacing={2}>
              <TextField
                label="Registered email address"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="username"
                autoFocus
              />
              <Button type="submit" variant="contained" size="large" disabled={loading} sx={{ py: 1.25 }}>
                {loading ? 'Please wait…' : 'Send reset code'}
              </Button>
            </Stack>
          </Box>

          <Typography variant="body2" color="text.secondary" align="center" sx={{ mt: 3 }}>
            Remembered it?{' '}
            <Link component={RouterLink} to="/login" fontWeight={700}>
              Back to sign in
            </Link>
          </Typography>
        </CardContent>
      </Card>

      <Typography variant="caption" color="text.secondary" align="center" sx={{ display: 'block', mt: 2.5 }}>
        For your security we never confirm whether an address is registered.
      </Typography>
    </AuthLayout>
  );
}
