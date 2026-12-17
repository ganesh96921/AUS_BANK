import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Box, Button, Card, CardContent, Chip, Stack, Typography } from '@mui/material';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';

import AuthLayout from '../../components/AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { accountTypeByRole } from '../../config/accountTypes';
import { roleHome } from '../../config/navigation';
import { brand } from '../../theme';

const REDIRECT_SECONDS = 4;

/** Confirmation shown immediately after a successful sign-in + OTP verification. */
export default function LoginSuccess() {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [seconds, setSeconds] = useState(REDIRECT_SECONDS);

  const meta = user ? accountTypeByRole[user.role] : null;
  const destination = user ? roleHome[user.role] || '/' : '/login';

  const goNow = () => navigate(destination, { replace: true });

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const id = setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) {
          clearInterval(id);
          navigate(destination, { replace: true });
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isAuthenticated, destination, navigate]);

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  const Icon = meta?.icon || AccountBalanceIcon;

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
        <CardContent sx={{ p: { xs: 2.5, sm: 3.5 }, textAlign: 'center' }}>
          <Box
            sx={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              display: 'grid',
              placeItems: 'center',
              bgcolor: `${brand.green}1A`,
              color: brand.green,
              mx: 'auto',
              mb: 2,
            }}
          >
            <CheckCircleRoundedIcon sx={{ fontSize: 36 }} />
          </Box>

          <Typography variant="h5" fontWeight={800}>
            Signed in successfully
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>
            Welcome back, {user.fullName || 'customer'}.
          </Typography>

          <Stack
            direction="row"
            spacing={1}
            justifyContent="center"
            alignItems="center"
            useFlexGap
            sx={{ mb: 3, flexWrap: 'wrap' }}
          >
            <Chip size="small" icon={<Icon />} label={meta?.label || user.role} variant="outlined" />
            <Chip size="small" label={`Customer ID ${user.customerId || '—'}`} variant="outlined" />
          </Stack>

          <Button variant="contained" size="large" fullWidth onClick={goNow} endIcon={<ArrowForwardIcon />} sx={{ py: 1.25 }}>
            Go to my dashboard
          </Button>

          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
            Redirecting automatically in {seconds}s…
          </Typography>

          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
            A login confirmation has been sent to your registered email address.
          </Typography>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
