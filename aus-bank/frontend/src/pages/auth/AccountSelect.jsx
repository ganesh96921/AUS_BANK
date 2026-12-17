import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Box, Card, CardActionArea, CardContent, Chip, Divider, Link, Stack, Typography } from '@mui/material';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';

import AuthLayout from '../../components/AuthLayout';
import DemoLogins from '../../components/DemoLogins';
import { accountTypeByRole, accountTypes } from '../../config/accountTypes';
import { demoAccounts } from '../../config/demoAccounts';
import { brand } from '../../theme';

/**
 * The Account section: the entry point for authentication. Each card routes to
 * that account type's own login screen.
 */
export default function AccountSelect() {
  const navigate = useNavigate();

  // Pre-fill the target login screen with the chosen demo credentials.
  const useDemo = (account) => {
    const path = accountTypeByRole[account.role]?.path || '/login';
    navigate(path, { state: { demo: account } });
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
          <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
            <Chip size="small" label="Secure sign in" icon={<LockOutlinedIcon />} variant="outlined" />
          </Stack>
          <Typography variant="h5" fontWeight={800}>
            Choose your account type
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>
            Select how you want to sign in. Access is verified against your registered role.
          </Typography>

          <Stack spacing={1.5}>
            {accountTypes.map((type) => {
              const Icon = type.icon;
              return (
                <Card
                  key={type.role}
                  variant="outlined"
                  sx={{ borderRadius: 2.5, borderColor: brand.border, overflow: 'hidden' }}
                >
                  <CardActionArea onClick={() => navigate(type.path)} sx={{ p: 0 }}>
                    <Stack direction="row" alignItems="center" spacing={2} sx={{ p: 2 }}>
                      <Box
                        sx={{
                          width: 46,
                          height: 46,
                          borderRadius: 2,
                          flexShrink: 0,
                          display: 'grid',
                          placeItems: 'center',
                          bgcolor: `${type.accent}14`,
                          color: type.accent,
                        }}
                      >
                        <Icon />
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="subtitle1" fontWeight={700}>
                          {type.label}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" noWrap>
                          {type.description}
                        </Typography>
                      </Box>
                      <ChevronRightIcon sx={{ color: 'text.disabled' }} />
                    </Stack>
                  </CardActionArea>
                </Card>
              );
            })}
          </Stack>

          <Divider sx={{ my: 3 }} />

          <Typography variant="body2" color="text.secondary" align="center">
            New to AUS BANK?{' '}
            <Link component={RouterLink} to="/register" fontWeight={700}>
              Open an account
            </Link>
          </Typography>

          <DemoLogins
            accounts={demoAccounts}
            onUse={useDemo}
            helper="Tap a row to jump to that sign-in screen with the details filled in."
          />
        </CardContent>
      </Card>

      <Typography variant="caption" color="text.secondary" align="center" sx={{ display: 'block', mt: 2.5 }}>
        Protected by 256-bit TLS encryption. Never share your one-time code with anyone.
      </Typography>
    </AuthLayout>
  );
}
