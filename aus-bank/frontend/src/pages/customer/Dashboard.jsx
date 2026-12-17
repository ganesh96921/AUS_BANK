﻿import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Avatar,
  Box,
  Button,
  Chip,
  Divider,
  Grid,
  LinearProgress,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import NorthEastIcon from '@mui/icons-material/NorthEast';
import SouthWestIcon from '@mui/icons-material/SouthWest';
import SendIcon from '@mui/icons-material/Send';
import PersonAddAlt1Icon from '@mui/icons-material/PersonAddAlt1';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import DescriptionIcon from '@mui/icons-material/Description';
import SavingsIcon from '@mui/icons-material/Savings';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import PaymentsIcon from '@mui/icons-material/Payments';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts';

import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import SectionCard from '../../components/SectionCard';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import AccountNumber from '../../components/AccountNumber';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatINR, formatDateTime, initials, timeAgo } from '../../utils/format';

const quickActions = [
  { label: 'Send Money', icon: SendIcon, to: '/app/transfer', color: brand.blue },
  { label: 'Add Beneficiary', icon: PersonAddAlt1Icon, to: '/app/beneficiaries', color: brand.green },
  { label: 'Pay Bills', icon: ReceiptLongIcon, to: '/app/transactions', color: '#8E63E8' },
  { label: 'Statements', icon: DescriptionIcon, to: '/app/statements', color: brand.gold },
  { label: 'Loan EMI', icon: SavingsIcon, to: '/app/loans', color: '#E8636A' },
  { label: 'KYC Centre', icon: VerifiedUserIcon, to: '/app/kyc', color: '#2E90FA' },
];

export default function Dashboard() {
  const { user, customerId } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      api.getAccounts(customerId),
      api.getTransactions(customerId),
      api.getNotifications(customerId),
    ])
      .then(([acc, txn, notes]) => {
        if (!active) return;
        setSummary(acc.summary);
        setAccounts(acc.accounts);
        setTransactions(txn.items.slice(0, 6));
        setNotifications(notes.slice(0, 4));
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [customerId]);

  const chartData = useMemo(() => {
    const buckets = {};
    transactions.forEach((t) => {
      const key = t.category;
      buckets[key] = (buckets[key] || 0) + (t.type === 'Debit' ? t.amount : 0);
    });
    return Object.entries(buckets)
      .filter(([, v]) => v > 0)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }, [transactions]);

  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening';
  const savingsGoal = 25000;
  const savingsProgress = Math.min(100, Math.round(((summary?.monthlySavings || 0) / savingsGoal) * 100));

  const columns = [
    {
      field: 'description',
      header: 'Transaction',
      minWidth: 260,
      render: (row) => (
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: 2,
              display: 'grid',
              placeItems: 'center',
              bgcolor: row.type === 'Credit' ? `${brand.green}14` : `${brand.red}14`,
              color: row.type === 'Credit' ? brand.green : brand.red,
            }}
          >
            {row.type === 'Credit' ? <SouthWestIcon fontSize="small" /> : <NorthEastIcon fontSize="small" />}
          </Box>
          <Box>
            <Typography variant="body2" fontWeight={600}>
              {row.description}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {formatDateTime(row.date)} · {row.channel}
            </Typography>
          </Box>
        </Stack>
      ),
    },
    { field: 'category', header: 'Category', minWidth: 130 },
    {
      field: 'amount',
      header: 'Amount',
      align: 'right',
      minWidth: 130,
      render: (row) => (
        <Typography
          variant="body2"
          fontWeight={700}
          color={row.type === 'Credit' ? 'success.main' : 'text.primary'}
        >
          {row.type === 'Credit' ? '+' : '−'} {formatINR(row.amount)}
        </Typography>
      ),
    },
    {
      field: 'status',
      header: 'Status',
      align: 'center',
      render: (row) => <StatusChip status={row.status} />,
    },
  ];

  return (
    <Box className="aus-fade-in">
      <PageHeader
        title={`${greeting}, ${user?.fullName?.split(' ')[0] || 'there'}`}
        subtitle={`Customer ID ${user?.customerId} · Last login ${timeAgo(user?.lastLogin)}`}
        action={
          <>
            <Button variant="outlined" startIcon={<DescriptionIcon />} onClick={() => navigate('/app/statements')}>
              Statement
            </Button>
            <Button variant="contained" startIcon={<SendIcon />} onClick={() => navigate('/app/transfer')}>
              Send Money
            </Button>
          </>
        }
      />

      <Grid container spacing={2.5}>
        {/* Balance hero card */}
        <Grid item xs={12} lg={8}>
          <Box
            className="aus-card-gradient"
            sx={{
              borderRadius: 4,
              p: { xs: 2.5, md: 3.5 },
              color: '#fff',
              position: 'relative',
              overflow: 'hidden',
              boxShadow: '0 18px 40px rgba(11,42,74,0.28)',
            }}
          >
            <Box
              sx={{
                position: 'absolute',
                width: 220,
                height: 220,
                borderRadius: '50%',
                top: -80,
                right: -40,
                bgcolor: 'rgba(255,255,255,0.06)',
              }}
            />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
              <Box>
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.7)', letterSpacing: '0.06em' }}>
                  TOTAL BALANCE
                </Typography>
                <Typography variant="h3" sx={{ mt: 0.5, fontWeight: 800 }}>
                  {formatINR(summary?.totalBalance || 0, { decimals: 2 })}
                </Typography>
                <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.72)', mt: 0.5 }}>
                  Across {summary?.accountCount || 0} accounts · Available {formatINR(summary?.availableBalance || 0)}
                </Typography>
              </Box>
              <Box sx={{ textAlign: { xs: 'left', sm: 'right' } }}>
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.7)', letterSpacing: '0.06em' }}>
                  MONTHLY SAVINGS
                </Typography>
                <Typography variant="h5" sx={{ mt: 0.5, fontWeight: 800, color: brand.gold }}>
                  + {formatINR(summary?.monthlySavings || 0, { decimals: 0 })}
                </Typography>
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.72)' }}>
                  This month
                </Typography>
              </Box>
            </Box>

            <Divider sx={{ my: 2.5, borderColor: 'rgba(255,255,255,0.14)' }} />

            <Grid container spacing={2}>
              {accounts.map((acc) => (
                <Grid item xs={12} sm={6} key={acc.id}>
                  <Box
                    sx={{
                      p: 1.75,
                      borderRadius: 3,
                      bgcolor: 'rgba(255,255,255,0.08)',
                      border: '1px solid rgba(255,255,255,0.12)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.5,
                    }}
                  >
                    <Avatar sx={{ bgcolor: 'rgba(255,255,255,0.16)', width: 38, height: 38 }}>
                      <AccountBalanceWalletIcon fontSize="small" />
                    </Avatar>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="body2" fontWeight={700} noWrap>
                        {acc.type === 'SAVINGS' ? 'Savings Account' : 'Current Account'}
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.7)' }}>
                        <AccountNumber
                          prefix="A/C "
                          value={acc.accountNumber}
                          variant="caption"
                          sx={{ color: 'inherit' }}
                        />{' '}
                        · {acc.branch}
                      </Typography>
                    </Box>
                    <Typography variant="body2" fontWeight={700}>
                      {formatINR(acc.balance, { decimals: 0 })}
                    </Typography>
                  </Box>
                </Grid>
              ))}
            </Grid>
          </Box>
        </Grid>

        {/* Savings goal */}
        <Grid item xs={12} lg={4}>
          <SectionCard title="Savings goal" subtitle="Target ₹25,000 this month" sx={{ height: '100%' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
              <Box sx={{ position: 'relative', display: 'inline-flex' }}>
                <Box
                  sx={{
                    width: 96,
                    height: 96,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    background: `conic-gradient(${brand.green} ${savingsProgress * 3.6}deg, ${brand.border} 0deg)`,
                  }}
                >
                  <Box
                    sx={{
                      width: 74,
                      height: 74,
                      borderRadius: '50%',
                      bgcolor: '#fff',
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    <Typography variant="h6" fontWeight={800}>
                      {savingsProgress}%
                    </Typography>
                  </Box>
                </Box>
              </Box>
              <Box>
                <Typography variant="h6" fontWeight={800}>
                  {formatINR(summary?.monthlySavings || 0, { decimals: 0 })}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  saved of {formatINR(savingsGoal, { decimals: 0 })} goal
                </Typography>
                <Chip
                  size="small"
                  label={savingsProgress >= 100 ? 'Goal achieved' : 'On track'}
                  color={savingsProgress >= 100 ? 'success' : 'info'}
                  sx={{ mt: 1 }}
                />
              </Box>
            </Box>
            <LinearProgress
              variant="determinate"
              value={savingsProgress}
              sx={{ mt: 2.5, height: 8, borderRadius: 4 }}
            />
            <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
              Keep saving to hit your monthly target.
            </Typography>
          </SectionCard>
        </Grid>

        {/* Quick actions */}
        <Grid item xs={12}>
          <SectionCard title="Quick actions">
            <Grid container spacing={1.5}>
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <Grid item xs={6} sm={4} md={2} key={action.label}>
                    <Box
                      onClick={() => navigate(action.to)}
                      sx={{
                        p: 2,
                        borderRadius: 3,
                        border: `1px solid ${brand.border}`,
                        cursor: 'pointer',
                        textAlign: 'center',
                        transition: 'all .18s ease',
                        '&:hover': { borderColor: action.color, boxShadow: 3, transform: 'translateY(-2px)' },
                      }}
                    >
                      <Box
                        sx={{
                          width: 44,
                          height: 44,
                          borderRadius: 2.5,
                          display: 'grid',
                          placeItems: 'center',
                          bgcolor: `${action.color}14`,
                          color: action.color,
                          mx: 'auto',
                          mb: 1,
                        }}
                      >
                        <Icon fontSize="small" />
                      </Box>
                      <Typography variant="body2" fontWeight={600}>
                        {action.label}
                      </Typography>
                    </Box>
                  </Grid>
                );
              })}
            </Grid>
          </SectionCard>
        </Grid>

        {/* KPI row */}
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Total Balance"
            value={formatINR(summary?.totalBalance || 0, { decimals: 0 })}
            icon={AccountBalanceWalletIcon}
            accent={brand.blue}
            delta="+2.4%"
            footer="vs last month"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Monthly Savings"
            value={formatINR(summary?.monthlySavings || 0, { decimals: 0 })}
            icon={SavingsIcon}
            accent={brand.green}
            delta="+8.1%"
            footer="this month"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Recent Debits"
            value={formatINR(
              transactions.filter((t) => t.type === 'Debit').reduce((s, t) => s + t.amount, 0),
              { decimals: 0, },
            )}
            icon={NorthEastIcon}
            accent={brand.red}
            delta="-3.2%"
            footer="last 6 transactions"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Available Balance"
            value={formatINR(summary?.availableBalance || 0, { decimals: 0 })}
            icon={PaymentsIcon}
            accent={brand.gold}
            footer="instantly usable"
            loading={loading}
          />
        </Grid>

        {/* Spending chart */}
        <Grid item xs={12} md={5}>
          <SectionCard title="Top spending categories" subtitle="By debit value">
            <Box sx={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ left: 8, right: 16 }}>
                  <CartesianGrid horizontal={false} stroke={brand.border} />
                  <XAxis type="number" tickFormatter={(v) => `${v / 1000}k`} fontSize={12} stroke={brand.slate} />
                  <YAxis type="category" dataKey="name" width={96} fontSize={12} stroke={brand.slate} />
                  <RTooltip formatter={(v) => formatINR(v, { decimals: 0 })} />
                  <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={18}>
                    {chartData.map((_, i) => (
                      <Cell key={i} fill={[brand.blue, brand.green, brand.gold, '#8E63E8', brand.red][i % 5]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </SectionCard>
        </Grid>

        {/* Recent transactions */}
        <Grid item xs={12} md={7}>
          <SectionCard
            title="Recent transactions"
            subtitle="Latest debit and credit activity"
            action={
              <Button size="small" endIcon={<ArrowForwardIcon />} onClick={() => navigate('/app/transactions')}>
                View all
              </Button>
            }
            noPadding
          >
            <DataTable columns={columns} rows={transactions} loading={loading} pageable={false} />
          </SectionCard>
        </Grid>

        {/* Notifications */}
        <Grid item xs={12} md={5}>
          <SectionCard
            title="Alerts & notifications"
            subtitle="Payment and security updates"
            action={
              <Button size="small" endIcon={<ArrowForwardIcon />} onClick={() => navigate('/app/notifications')}>
                All
              </Button>
            }
            noPadding
          >
            <List sx={{ py: 0 }}>
              {notifications.map((note, idx) => (
                <Box key={note.id}>
                  <ListItem alignItems="flex-start" sx={{ px: 2.5, py: 1.75 }}>
                    <ListItemAvatar>
                      <Avatar
                        sx={{
                          bgcolor:
                            note.severity === 'SUCCESS'
                              ? `${brand.green}14`
                              : note.severity === 'WARNING'
                                ? `${brand.gold}1A`
                                : `${brand.blue}14`,
                          color:
                            note.severity === 'SUCCESS'
                              ? brand.green
                              : note.severity === 'WARNING'
                                ? brand.gold
                                : brand.blue,
                          width: 38,
                          height: 38,
                        }}
                      >
                        <ShowChartIcon fontSize="small" />
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      primary={
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
                          <Typography variant="body2" fontWeight={700}>
                            {note.title}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                            {timeAgo(note.createdAt)}
                          </Typography>
                        </Box>
                      }
                      secondary={
                        <Typography variant="caption" color="text.secondary">
                          {note.message}
                        </Typography>
                      }
                    />
                  </ListItem>
                  {idx < notifications.length - 1 && <Divider component="li" />}
                </Box>
              ))}
              {!loading && notifications.length === 0 && (
                <ListItem sx={{ px: 2.5, py: 3 }}>
                  <ListItemText primary="No notifications yet." />
                </ListItem>
              )}
            </List>
          </SectionCard>
        </Grid>
      </Grid>
    </Box>
  );
}
