import { useEffect, useMemo, useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Chip,
  Divider,
  Grid,
  IconButton,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Stack,
  Tab,
  Tabs,
  Tooltip,
  Typography,
} from '@mui/material';
import { useSnackbar } from 'notistack';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import MarkEmailReadIcon from '@mui/icons-material/MarkEmailRead';
import NotificationsNoneIcon from '@mui/icons-material/NotificationsNone';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import SecurityIcon from '@mui/icons-material/Security';
import PaymentsIcon from '@mui/icons-material/Payments';

import PageHeader from '../../components/PageHeader';
import SectionCard from '../../components/SectionCard';
import StatCard from '../../components/StatCard';
import EmptyState from '../../components/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { timeAgo } from '../../utils/format';

const SEVERITY = {
  SUCCESS: { color: brand.green, Icon: CheckCircleIcon },
  WARNING: { color: brand.gold, Icon: WarningAmberIcon },
  ERROR: { color: brand.red, Icon: ErrorOutlineIcon },
  INFO: { color: brand.blue, Icon: InfoOutlinedIcon },
};

const CATEGORY_COLOR = { PAYMENT: 'primary', SECURITY: 'error', LOAN: 'warning', INFO: 'info' };

export default function Notifications() {
  const { customerId } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState('ALL');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getNotifications(customerId)
      .then((res) => active && setNotifications(res))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [customerId]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const securityCount = notifications.filter((n) => n.category === 'SECURITY').length;
  const paymentCount = notifications.filter((n) => n.category === 'PAYMENT').length;

  const filtered = useMemo(
    () => (filter === 'UNREAD' ? notifications.filter((n) => !n.read) : notifications),
    [notifications, filter],
  );

  const markRead = async (note) => {
    if (note.read) return;
    setNotifications((prev) => prev.map((n) => (n.id === note.id ? { ...n, read: true } : n)));
    try {
      await api.markNotificationRead(note.id);
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not update the notification.', { variant: 'error' });
    }
  };

  const markAllRead = async () => {
    try {
      await api.markAllNotificationsRead(customerId);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      enqueueSnackbar('All notifications marked as read', { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not mark notifications as read.', { variant: 'error' });
    }
  };

  return (
    <Box className="aus-fade-in">
      <PageHeader
        title="Notifications"
        subtitle="Payment and security alerts"
        action={
          <>
            <Tabs value={filter} onChange={(_, value) => setFilter(value)} sx={{ minHeight: 0 }}>
              <Tab value="ALL" label="All" sx={{ minHeight: 0 }} />
              <Tab value="UNREAD" label={unreadCount ? `Unread (${unreadCount})` : 'Unread'} sx={{ minHeight: 0 }} />
            </Tabs>
            <Button variant="contained" startIcon={<DoneAllIcon />} disabled={!unreadCount} onClick={markAllRead}>
              Mark all as read
            </Button>
          </>
        }
      />

      <Stack spacing={2.5}>
        <Grid container spacing={2.5}>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard label="Total" value={notifications.length} icon={NotificationsNoneIcon} accent={brand.blue} footer="all time" loading={loading} />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard label="Unread" value={unreadCount} icon={NotificationsActiveIcon} accent={brand.gold} footer="need attention" loading={loading} />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard label="Security alerts" value={securityCount} icon={SecurityIcon} accent={brand.red} footer="account safety" loading={loading} />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard label="Payment alerts" value={paymentCount} icon={PaymentsIcon} accent={brand.green} footer="transactions" loading={loading} />
          </Grid>
        </Grid>

        <SectionCard title="Your alerts" subtitle="Newest first" noPadding>
          {loading ? (
            <Box sx={{ p: 2.5 }}>
              <Typography variant="body2" color="text.secondary">Loading notifications…</Typography>
            </Box>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={NotificationsNoneIcon}
              title={filter === 'UNREAD' ? 'You are all caught up' : 'No notifications yet'}
              description={
                filter === 'UNREAD'
                  ? 'There are no unread notifications right now.'
                  : 'Payment and security alerts will appear here as they happen.'
              }
            />
          ) : (
            <List sx={{ py: 0 }}>
              {filtered.map((note, idx) => {
                const meta = SEVERITY[note.severity] || SEVERITY.INFO;
                const Icon = meta.Icon;
                return (
                  <Box key={note.id}>
                    <ListItem
                      alignItems="flex-start"
                      onClick={() => markRead(note)}
                      sx={{
                        px: 2.5,
                        py: 2,
                        cursor: note.read ? 'default' : 'pointer',
                        borderLeft: note.read ? '3px solid transparent' : `3px solid ${brand.blue}`,
                        bgcolor: note.read ? 'transparent' : `${brand.blue}08`,
                        transition: 'background-color .18s ease',
                      }}
                      secondaryAction={
                        !note.read ? (
                          <Tooltip title="Mark as read">
                            <IconButton
                              edge="end"
                              size="small"
                              onClick={(event) => {
                                event.stopPropagation();
                                markRead(note);
                              }}
                            >
                              <MarkEmailReadIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        ) : null
                      }
                    >
                      <ListItemAvatar>
                        <Avatar sx={{ bgcolor: `${meta.color}14`, color: meta.color, width: 42, height: 42 }}>
                          <Icon fontSize="small" />
                        </Avatar>
                      </ListItemAvatar>
                      <ListItemText
                        primary={
                          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                            <Typography variant="body2" fontWeight={note.read ? 600 : 700}>
                              {note.title}
                            </Typography>
                            {!note.read && <Chip label="New" size="small" color="primary" sx={{ height: 20 }} />}
                          </Stack>
                        }
                        secondary={
                          <Box sx={{ mt: 0.5, pr: 4 }}>
                            <Typography variant="body2" color="text.secondary">
                              {note.message}
                            </Typography>
                            <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1 }}>
                              <Chip
                                label={note.category}
                                size="small"
                                variant="outlined"
                                color={CATEGORY_COLOR[note.category] || 'default'}
                                sx={{ height: 20 }}
                              />
                              <Typography variant="caption" color="text.secondary">
                                {timeAgo(note.createdAt)}
                              </Typography>
                            </Stack>
                          </Box>
                        }
                      />
                    </ListItem>
                    {idx < filtered.length - 1 && <Divider component="li" />}
                  </Box>
                );
              })}
            </List>
          )}
        </SectionCard>
      </Stack>
    </Box>
  );
}
