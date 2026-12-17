import { Box, Chip, Divider, Stack, Typography } from '@mui/material';
import { Outlet } from 'react-router-dom';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import BoltOutlinedIcon from '@mui/icons-material/BoltOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { brand } from '../theme';

const highlights = [
  { icon: ShieldOutlinedIcon, title: 'Bank-grade security', text: '256-bit encryption, 2FA and continuous fraud monitoring.' },
  { icon: BoltOutlinedIcon, title: 'Instant transfers', text: 'IMPS, NEFT and RTGS payments settled in seconds.' },
  { icon: LockOutlinedIcon, title: 'Your data, protected', text: 'RBI-compliant, ISO 27001 certified infrastructure.' },
];

/**
 * Split-screen shell for every public authentication screen: a branded
 * marketing panel on the left and the routed form on the right.
 */
export default function AuthLayout({ children }) {
  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      {/* Brand panel */}
      <Box
        className="aus-brand-gradient"
        sx={{
          display: { xs: 'none', lg: 'flex' },
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: '46%',
          p: 5,
          color: '#fff',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box
            sx={{
              width: 46,
              height: 46,
              borderRadius: 2.5,
              display: 'grid',
              placeItems: 'center',
              bgcolor: 'rgba(255,255,255,0.12)',
              border: '1px solid rgba(255,255,255,0.18)',
            }}
          >
            <AccountBalanceIcon sx={{ color: brand.gold }} />
          </Box>
          <Box>
            <Typography variant="h6" fontWeight={800} lineHeight={1.1}>
              AUS BANK
            </Typography>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.7)' }}>
              Digital Banking
            </Typography>
          </Box>
        </Box>

        <Box sx={{ maxWidth: 460 }}>
          <Typography variant="h3" sx={{ fontWeight: 800, mb: 2, letterSpacing: '-0.02em' }}>
            Banking that feels effortless.
          </Typography>
          <Typography variant="body1" sx={{ color: 'rgba(255,255,255,0.78)', mb: 4 }}>
            Manage accounts, transfer money, apply for loans and stay on top of your finances —
            all from one secure platform.
          </Typography>

          <Stack spacing={2.5}>
            {highlights.map((h) => {
              const Icon = h.icon;
              return (
                <Stack key={h.title} direction="row" spacing={2} alignItems="flex-start">
                  <Box
                    sx={{
                      width: 42,
                      height: 42,
                      borderRadius: 2,
                      display: 'grid',
                      placeItems: 'center',
                      bgcolor: 'rgba(255,255,255,0.12)',
                      flexShrink: 0,
                    }}
                  >
                    <Icon fontSize="small" />
                  </Box>
                  <Box>
                    <Typography variant="subtitle2" fontWeight={700}>
                      {h.title}
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.7)' }}>
                      {h.text}
                    </Typography>
                  </Box>
                </Stack>
              );
            })}
          </Stack>
        </Box>

        <Box>
          <Divider sx={{ borderColor: 'rgba(255,255,255,0.16)', mb: 2 }} />
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Chip size="small" label="RBI Regulated" sx={{ bgcolor: 'rgba(255,255,255,0.12)', color: '#fff' }} />
            <Chip size="small" label="ISO 27001" sx={{ bgcolor: 'rgba(255,255,255,0.12)', color: '#fff' }} />
            <Chip size="small" label="Deposits insured up to ₹5 Lakh" sx={{ bgcolor: 'rgba(255,255,255,0.12)', color: '#fff' }} />
          </Stack>
        </Box>
      </Box>

      {/* Form panel */}
      <Box
        sx={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: { xs: 2.5, sm: 4 },
          overflowY: 'auto',
        }}
      >
        <Box sx={{ width: '100%', maxWidth: 460 }}>
          {children ?? <Outlet />}
        </Box>
      </Box>
    </Box>
  );
}
