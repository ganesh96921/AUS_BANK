import { Box, Typography, Link, Divider } from '@mui/material';
import { brand } from '../theme';

export default function Footer() {
  return (
    <Box component="footer" sx={{ px: { xs: 2, md: 3.5 }, py: 2.5 }}>
      <Divider sx={{ mb: 2 }} />
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 1.5,
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Typography variant="caption" color="text.secondary">
          © {new Date().getFullYear()} AUS BANK Ltd. All rights reserved. Licensed by the Reserve Bank of India.
        </Typography>
        <Box sx={{ display: 'flex', gap: 2.5 }}>
          {['Privacy Policy', 'Terms of Use', 'Security', 'Grievance Redressal'].map((item) => (
            <Link key={item} href="#" variant="caption" sx={{ color: brand.slate, '&:hover': { color: brand.blue } }}>
              {item}
            </Link>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
