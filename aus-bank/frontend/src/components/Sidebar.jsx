import { useMemo } from 'react';
import { Box, List, ListItemButton, ListItemIcon, ListItemText, Typography, Divider, Chip } from '@mui/material';
import { NavLink, useLocation } from 'react-router-dom';
import LogoIcon from '@mui/icons-material/AccountBalance';
import { brand } from '../theme';
import { workspaceMeta } from '../config/navigation';
import { useAuth } from '../context/AuthContext';

/**
 * Dark, fixed navigation rail. Renders the navigation set for the active
 * workspace and highlights the current route. In the admin workspace a Sub
 * Administrator only sees the modules the Main Administrator granted them.
 */
export default function Sidebar({ nav, workspace = 'CUSTOMER', onNavigate }) {
  const location = useLocation();
  const { user } = useAuth();
  const meta = workspaceMeta[workspace] || workspaceMeta.CUSTOMER;

  const items = useMemo(() => {
    if (workspace !== 'ADMIN' || !user) return nav;
    if (user.adminType === 'SUPER') return nav;
    const granted = Array.isArray(user.permissions) ? user.permissions : [];
    return nav.filter((item) => {
      if (item.superOnly) return false;
      return !item.permission || granted.includes(item.permission);
    });
  }, [nav, workspace, user]);

  return (
    <Box
      sx={{
        width: 264,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        color: '#E6EDF6',
        background: `linear-gradient(180deg, ${brand.navyDeep} 0%, ${brand.navy} 100%)`,
      }}
    >
      <Box sx={{ px: 2.5, py: 2.5, display: 'flex', alignItems: 'center', gap: 1.25 }}>
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: 2,
            display: 'grid',
            placeItems: 'center',
            bgcolor: 'rgba(255,255,255,0.10)',
            border: '1px solid rgba(255,255,255,0.14)',
          }}
        >
          <LogoIcon sx={{ color: brand.gold, fontSize: 22 }} />
        </Box>
        <Box>
          <Typography variant="subtitle1" sx={{ color: '#fff', lineHeight: 1.1, fontWeight: 800, letterSpacing: '-0.01em' }}>
            AUS BANK
          </Typography>
          <Typography variant="caption" sx={{ color: 'rgba(230,237,246,0.62)' }}>
            Digital Banking
          </Typography>
        </Box>
      </Box>

      <Divider sx={{ borderColor: 'rgba(255,255,255,0.08)' }} />

      <Box sx={{ px: 2.5, pt: 2, pb: 1 }}>
        <Chip
          size="small"
          label={meta.short}
          sx={{ bgcolor: 'rgba(245,166,35,0.16)', color: brand.gold, fontWeight: 700 }}
        />
      </Box>

      <List sx={{ px: 1.5, py: 1, flex: 1, overflowY: 'auto' }}>
        {items.map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
          return (
            <ListItemButton
              key={item.path}
              component={NavLink}
              to={item.path}
              onClick={onNavigate}
              sx={{
                mb: 0.5,
                color: active ? '#fff' : 'rgba(230,237,246,0.78)',
                bgcolor: active ? 'rgba(30,111,232,0.24)' : 'transparent',
                borderLeft: active ? `3px solid ${brand.gold}` : '3px solid transparent',
                '&:hover': { bgcolor: 'rgba(255,255,255,0.08)', color: '#fff' },
              }}
            >
              <ListItemIcon sx={{ minWidth: 40, color: 'inherit' }}>
                <Icon fontSize="small" />
              </ListItemIcon>
              <ListItemText
                primary={item.label}
                primaryTypographyProps={{ fontSize: 14, fontWeight: active ? 700 : 500 }}
              />
            </ListItemButton>
          );
        })}
      </List>

      <Box sx={{ px: 2.5, py: 2, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
        <Typography variant="caption" sx={{ color: 'rgba(230,237,246,0.5)' }}>
          {meta.title}
        </Typography>
      </Box>
    </Box>
  );
}
