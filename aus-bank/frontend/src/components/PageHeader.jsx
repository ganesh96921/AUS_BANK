import { Box, Typography } from '@mui/material';

/** Consistent page title row with an optional right-aligned action slot. */
export default function PageHeader({ title, subtitle, action, sx }) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 2,
        alignItems: { xs: 'flex-start', sm: 'center' },
        justifyContent: 'space-between',
        mb: 3,
        ...sx,
      }}
    >
      <Box>
        <Typography variant="h5" color="text.primary">
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {action && <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>{action}</Box>}
    </Box>
  );
}
