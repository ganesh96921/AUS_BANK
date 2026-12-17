import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AppBar,
  Avatar,
  Badge,
  Box,
  Divider,
  IconButton,
  InputBase,
  Menu,
  MenuItem,
  Toolbar,
  Tooltip,
  Typography,
  ListItemText,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import MenuIcon from '@mui/icons-material/Menu';
import SearchIcon from '@mui/icons-material/Search';
import NotificationsNoneIcon from '@mui/icons-material/NotificationsNone';
import LogoutIcon from '@mui/icons-material/Logout';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import LockResetIcon from '@mui/icons-material/LockReset';
import { brand } from '../theme';
import { useAuth } from '../context/AuthContext';
import { initials } from '../utils/format';
import { workspaceMeta } from '../config/navigation';
import { api } from '../services/api';

/** Top app bar: global search, notifications and the profile menu. */
export default function Navbar({ onMenuClick, onSearch }) {
  const { user, role, customerId, logout } = useAuth();
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState(null);
  const [unread, setUnread] = useState(0);
  const [term, setTerm] = useState('');

  useEffect(() => {
    let active = true;
    if (role === 'CUSTOMER' && customerId) {
      api
        .getNotifications(customerId)
        .then((list) => active && setUnread(list.filter((n) => !n.read).length))
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [role, customerId]);

  const handleLogout = () => {
    setAnchor(null);
    logout();
    navigate('/login');
  };

  const submitSearch = (e) => {
    if (e.key === 'Enter' && onSearch) onSearch(term);
  };

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        bgcolor: '#FFFFFF',
        color: brand.ink,
        borderBottom: `1px solid ${brand.border}`,
      }}
    >
      <Toolbar sx={{ gap: 1.5, minHeight: { xs: 64, md: 72 } }}>
        <IconButton edge="start" onClick={onMenuClick} sx={{ display: { md: 'none' } }}>
          <MenuIcon />
        </IconButton>

        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            px: 1.75,
            py: 0.75,
            borderRadius: 2.5,
            bgcolor: brand.canvas,
            border: `1px solid ${brand.border}`,
            maxWidth: 420,
            flex: 1,
          }}
        >
          <SearchIcon fontSize="small" sx={{ color: 'text.secondary' }} />
          <InputBase
            placeholder="Search transactions, accounts, beneficiaries…"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={submitSearch}
            sx={{ fontSize: 14, flex: 1 }}
          />
        </Box>

        <Box sx={{ flex: 1 }} />

        <Tooltip title="Notifications">
          <IconButton
            onClick={() => navigate(role === 'CUSTOMER' ? '/app/notifications' : '/admin/dashboard')}
            sx={{ bgcolor: brand.canvas, border: `1px solid ${brand.border}` }}
          >
            <Badge badgeContent={unread} color="error" max={9}>
              <NotificationsNoneIcon fontSize="small" />
            </Badge>
          </IconButton>
        </Tooltip>

        <Box
          onClick={(e) => setAnchor(e.currentTarget)}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.25,
            pl: 0.75,
            pr: 1.5,
            py: 0.5,
            borderRadius: 2.5,
            cursor: 'pointer',
            border: `1px solid ${brand.border}`,
            bgcolor: brand.canvas,
            '&:hover': { bgcolor: alpha(brand.blue, 0.06) },
          }}
        >
          <Avatar sx={{ width: 34, height: 34, bgcolor: user?.avatarColor || brand.blue, fontSize: 14, fontWeight: 700 }}>
            {initials(user?.fullName)}
          </Avatar>
          <Box sx={{ display: { xs: 'none', sm: 'block' }, lineHeight: 1.15 }}>
            <Typography variant="body2" fontWeight={700} color="text.primary">
              {user?.fullName}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {workspaceMeta[role]?.short || role}
            </Typography>
          </Box>
        </Box>
      </Toolbar>

      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{ sx: { mt: 1, minWidth: 260, borderRadius: 2 } }}
      >
        <Box sx={{ px: 2, py: 1.5 }}>
          <Typography variant="subtitle2" color="text.primary">
            {user?.fullName}
          </Typography>
          <Typography variant="caption" color="text.secondary" display="block">
            {user?.email}
          </Typography>
          {user?.customerId && (
            <Typography variant="caption" color="text.secondary" display="block">
              {user.customerId}
            </Typography>
          )}
        </Box>
        <Divider />
        <MenuItem
          onClick={() => {
            setAnchor(null);
            navigate(role === 'CUSTOMER' ? '/app/profile' : role === 'EMPLOYEE' ? '/employee/profile' : '/admin/dashboard');
          }}
        >
          <PersonOutlineIcon fontSize="small" sx={{ mr: 1.5, color: 'text.secondary' }} />
          <ListItemText>My profile</ListItemText>
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchor(null);
            navigate(role === 'CUSTOMER' ? '/app/kyc' : '/admin/settings');
          }}
        >
          <BadgeOutlinedIcon fontSize="small" sx={{ mr: 1.5, color: 'text.secondary' }} />
          <ListItemText>{role === 'CUSTOMER' ? 'KYC documents' : 'System settings'}</ListItemText>
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchor(null);
            navigate('/forgot-password');
          }}
        >
          <LockResetIcon fontSize="small" sx={{ mr: 1.5, color: 'text.secondary' }} />
          <ListItemText>Change password</ListItemText>
        </MenuItem>
        <Divider />
        <MenuItem onClick={handleLogout} sx={{ color: 'error.main' }}>
          <LogoutIcon fontSize="small" sx={{ mr: 1.5 }} />
          <ListItemText>Sign out</ListItemText>
        </MenuItem>
      </Menu>
    </AppBar>
  );
}
