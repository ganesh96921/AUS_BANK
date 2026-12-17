import { Box, Card, CardContent, Skeleton, Typography } from '@mui/material';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import { brand } from '../theme';

/**
 * KPI tile. `accent` picks the icon chip colour; `delta` renders an
 * up/down trend indicator (e.g. "+2.4%" / "-1.1%").
 */
export default function StatCard({ label, value, delta, icon: Icon, accent = brand.blue, footer, loading }) {
  const positive = typeof delta === 'string' && !delta.startsWith('-');
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ p: 2.5 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2 }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {label}
            </Typography>
            {loading ? (
              <Skeleton width={140} height={40} />
            ) : (
              <Typography variant="h5" sx={{ mt: 0.5, fontWeight: 800, letterSpacing: '-0.02em' }}>
                {value}
              </Typography>
            )}
          </Box>
          {Icon && (
            <Box
              sx={{
                width: 46,
                height: 46,
                borderRadius: 2.5,
                display: 'grid',
                placeItems: 'center',
                bgcolor: `${accent}14`,
                color: accent,
                flexShrink: 0,
              }}
            >
              <Icon fontSize="small" />
            </Box>
          )}
        </Box>

        {(delta || footer) && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1.5 }}>
            {delta && (
              <Box
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 0.25,
                  px: 0.75,
                  py: 0.25,
                  borderRadius: 1,
                  bgcolor: positive ? `${brand.green}14` : `${brand.red}14`,
                  color: positive ? brand.green : brand.red,
                }}
              >
                {positive ? <TrendingUpIcon sx={{ fontSize: 15 }} /> : <TrendingDownIcon sx={{ fontSize: 15 }} />}
                <Typography variant="caption" fontWeight={700}>
                  {delta}
                </Typography>
              </Box>
            )}
            {footer && (
              <Typography variant="caption" color="text.secondary">
                {footer}
              </Typography>
            )}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
