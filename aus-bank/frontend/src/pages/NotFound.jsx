import { Box, Button, Container, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { brand } from '../theme';
import LogoIcon from '@mui/icons-material/AccountBalance';

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', bgcolor: 'background.default' }}>
      <Container maxWidth="sm" sx={{ textAlign: 'center' }}>
        <Box
          sx={{
            width: 72,
            height: 72,
            borderRadius: 3,
            display: 'grid',
            placeItems: 'center',
            bgcolor: brand.navy,
            mx: 'auto',
            mb: 3,
          }}
        >
          <LogoIcon sx={{ color: brand.gold, fontSize: 34 }} />
        </Box>
        <Typography variant="h3" fontWeight={800}>
          404
        </Typography>
        <Typography variant="h6" color="text.secondary" sx={{ mt: 1 }}>
          We couldn’t find the page you’re looking for.
        </Typography>
        <Button variant="contained" sx={{ mt: 3 }} onClick={() => navigate('/')}>
          Back to safety
        </Button>
      </Container>
    </Box>
  );
}
