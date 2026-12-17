import { Box, Card, CardContent, Divider, Typography } from '@mui/material';

/** Paper panel with an optional title row, used to group related content. */
export default function SectionCard({ title, subtitle, action, children, noPadding, sx, contentSx }) {
  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column', ...sx }}>
      {(title || action) && (
        <>
          <Box
            sx={{
              px: 2.5,
              py: 2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 2,
            }}
          >
            <Box>
              {title && (
                <Typography variant="subtitle1" fontWeight={700} color="text.primary">
                  {title}
                </Typography>
              )}
              {subtitle && (
                <Typography variant="caption" color="text.secondary">
                  {subtitle}
                </Typography>
              )}
            </Box>
            {action}
          </Box>
          <Divider />
        </>
      )}
      <CardContent sx={{ p: noPadding ? 0 : 2.5, flex: 1, '&:last-child': { pb: noPadding ? 0 : 2.5 }, ...contentSx }}>
        {children}
      </CardContent>
    </Card>
  );
}
