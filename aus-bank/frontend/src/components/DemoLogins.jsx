import { Box, ButtonBase, Chip, Stack, Typography } from '@mui/material';
import BoltOutlinedIcon from '@mui/icons-material/BoltOutlined';

import { accountTypeByRole } from '../config/accountTypes';
import { brand } from '../theme';

/**
 * Local QA helper that surfaces the sample credentials seeded by the backend so
 * they are discoverable without reading source. Picking a row only pre-fills the
 * form (or routes to the right login) — it never bypasses authentication.
 */
export default function DemoLogins({ accounts = [], onUse, helper = 'Tap a row to use these details.' }) {
  if (!accounts.length) return null;

  return (
    <Box sx={{ mt: 3, border: '1px dashed', borderColor: brand.border, borderRadius: 2.5, p: 1.75 }}>
      <Stack direction="row" alignItems="center" spacing={0.75} sx={{ mb: 1.25 }}>
        <BoltOutlinedIcon sx={{ fontSize: 18, color: brand.gold }} />
        <Typography variant="subtitle2" fontWeight={800}>
          Demo logins
        </Typography>
      </Stack>

      {helper && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25 }}>
          {helper}
        </Typography>
      )}

      <Stack spacing={1}>
        {accounts.map((account) => {
          const meta = accountTypeByRole[account.role];
          return (
            <ButtonBase
              key={account.email}
              onClick={() => onUse?.(account)}
              focusRipple
              sx={{
                width: '100%',
                display: 'block',
                textAlign: 'left',
                p: 1.25,
                borderRadius: 2,
                border: '1px solid',
                borderColor: brand.border,
                '&:hover': { borderColor: meta?.accent || brand.blue },
              }}
            >
              <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 0.25 }}>
                <Chip
                  size="small"
                  label={meta?.label || account.role}
                  sx={{
                    height: 20,
                    fontWeight: 700,
                    bgcolor: `${meta?.accent || brand.blue}14`,
                    color: meta?.accent || brand.blue,
                  }}
                />
                <Typography variant="body2" fontWeight={700}>
                  {account.name}
                </Typography>
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                {account.email}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                Password: {account.password}
              </Typography>
            </ButtonBase>
          );
        })}
      </Stack>
    </Box>
  );
}
