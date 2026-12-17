import { useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Divider,
  IconButton,
  InputAdornment,
  Link,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import { useSnackbar } from 'notistack';

import AuthLayout from '../../components/AuthLayout';
import DemoLogins from '../../components/DemoLogins';
import { useAuth } from '../../context/AuthContext';
import { accountTypeByRole } from '../../config/accountTypes';
import { demoAccountsForRole } from '../../config/demoAccounts';
import { brand } from '../../theme';

/**
 * Per-account-type sign-in form. The account type is fixed by the route the
 * user picked on the chooser and is only a hint — the role that actually
 * grants access is always the one the backend reads from the database.
 */
export default function RoleLogin({ accountType = 'CUSTOMER' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { beginLogin } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const meta = accountTypeByRole[accountType] || accountTypeByRole.CUSTOMER;
  const Icon = meta.icon;
  const demo = location.state?.demo;

  const [identifier, setIdentifier] = useState(demo?.email || '');
  const [password, setPassword] = useState(demo?.password || '');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const useDemo = (account) => {
    setIdentifier(account.email);
    setPassword(account.password);
    setError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!identifier.trim()) {
      setError(`${meta.emailLabel} is required.`);
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await beginLogin({
        identifier: identifier.trim(),
        password,
        accountType: meta.role,
      });
      enqueueSnackbar(res.message || 'A verification code has been sent.', { variant: 'success' });
      navigate('/verify-otp');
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
              bgcolor: `${meta.accent}14`,
              color: meta.accent,
              mb: 2,
            }}
          >
            <Icon />
          </Box>
          <Typography variant="h5" fontWeight={800}>
            Sign in as {meta.label}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>
            {meta.description}
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
              {error}
            </Alert>
          )}

          <Box component="form" onSubmit={submit} noValidate>
            <Stack spacing={2}>
              <TextField
                label={meta.emailLabel}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                helperText={meta.emailHelper}
                autoComplete="username"
                autoFocus
              />
              <TextField
                label="Password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        edge="end"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />
              <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Link component={RouterLink} to="/forgot-password" variant="body2" fontWeight={600}>
                  Forgot password?
                </Link>
              </Box>
              <Button type="submit" variant="contained" size="large" disabled={loading} sx={{ py: 1.25 }}>
                {loading ? 'Verifying…' : 'Continue'}
              </Button>
            </Stack>
          </Box>

          <Divider sx={{ my: 3 }} />

          <Stack spacing={1} alignItems="center">
            <Typography variant="body2" color="text.secondary">
              New to AUS BANK?{' '}
              <Link component={RouterLink} to="/register" fontWeight={700}>
                Open an account
              </Link>
            </Typography>
            <Link component={RouterLink} to="/login" variant="body2" fontWeight={600}>
              Change account type
            </Link>
          </Stack>

          <DemoLogins accounts={demoAccountsForRole(meta.role)} onUse={useDemo} />
        </CardContent>
      </Card>

      <Typography variant="caption" color="text.secondary" align="center" sx={{ display: 'block', mt: 2.5 }}>
        Protected by 256-bit TLS encryption. Never share your one-time code with anyone.
      </Typography>
    </AuthLayout>
  );
}
