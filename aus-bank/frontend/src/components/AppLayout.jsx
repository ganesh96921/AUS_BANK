import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { Box, Drawer } from '@mui/material';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import Footer from './Footer';

/**
 * Shared chrome for all authenticated workspaces: fixed sidebar, top app bar,
 * routed content area and footer.
 */
export default function AppLayout({ nav, workspace }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleSearch = (term) => {
    if (term) navigate(`/${workspace === 'ADMIN' ? 'admin' : workspace === 'EMPLOYEE' ? 'employee' : 'app'}/transactions`);
  };

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <Box sx={{ display: { xs: 'none', md: 'block' }, position: 'sticky', top: 0, height: '100vh', flexShrink: 0 }}>
        <Sidebar nav={nav} workspace={workspace} />
      </Box>

      <Drawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{ display: { md: 'none' }, '& .MuiDrawer-paper': { border: 0 } }}
      >
        <Sidebar nav={nav} workspace={workspace} onNavigate={() => setMobileOpen(false)} />
      </Drawer>

      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <Navbar onMenuClick={() => setMobileOpen(true)} onSearch={handleSearch} />
        <Box component="main" sx={{ flex: 1, p: { xs: 2, md: 3.5 }, maxWidth: 1440, width: '100%', mx: 'auto' }}>
          <Outlet />
        </Box>
        <Footer />
      </Box>
    </Box>
  );
}
