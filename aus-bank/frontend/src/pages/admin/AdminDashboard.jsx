import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, Chip, Divider, Grid, List, ListItem, Stack, Typography } from '@mui/material';
import GroupsIcon from '@mui/icons-material/Groups';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import PaymentsIcon from '@mui/icons-material/Payments';
import GppMaybeIcon from '@mui/icons-material/GppMaybe';
import PeopleAltIcon from '@mui/icons-material/PeopleAlt';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import SavingsIcon from '@mui/icons-material/Savings';
import BlockIcon from '@mui/icons-material/Block';
import BarChartIcon from '@mui/icons-material/BarChart';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts';

import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import SectionCard from '../../components/SectionCard';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatINR, timeAgo } from '../../utils/format';

const SEVERITY_COLOR = { LOW: brand.slate, MEDIUM: brand.gold, HIGH: brand.red, CRITICAL: brand.navyDeep };
const PIE_COLORS = [brand.blue, brand.green, brand.gold, '#8E63E8', brand.red, '#2E90FA'];

const riskBand = (score) => (score >= 80 ? 'error' : score >= 60 ? 'warning' : 'success');
const chipOnGradient = { bgcolor: 'rgba(255,255,255,0.14)', color: '#fff', border: '1px solid rgba(255,255,255,0.2)' };

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getAdminOverview()
      .then((res) => active && setData(res))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const metrics = data?.metrics || {};
  const series = data?.series || [];
  const byCategory = data?.byCategory || [];
  const auditLogs = data?.auditLogs || [];
  const fraudAlerts = data?.fraudAlerts || [];

  return (
    <Box className="aus-fade-in">
      <PageHeader
        title="System Overview"
        subtitle="Bank-wide health, compliance and risk at a glance"
        action={
          <>
            <Button variant="outlined" startIcon={<GppMaybeIcon />} onClick={() => navigate('/admin/fraud')}>
              Fraud Monitoring
            </Button>
            <Button variant="contained" startIcon={<BarChartIcon />} onClick={() => navigate('/admin/reports')}>
              Reports
            </Button>
          </>
        }
      />

      <Grid container spacing={2.5}>
        {/* Hero banner */}
        <Grid item xs={12}>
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
                width: 240,
                height: 240,
                borderRadius: '50%',
                top: -90,
                right: -60,
                bgcolor: 'rgba(255,255,255,0.06)',
              }}
            />
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              spacing={3}
              justifyContent="space-between"
              sx={{ position: 'relative' }}
            >
              <Box>
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.7)', letterSpacing: '0.06em' }}>
                  TOTAL DEPOSITS
                </Typography>
                <Typography variant="h3" sx={{ mt: 0.5, fontWeight: 800 }}>
                  {formatINR(metrics.totalDeposits || 0, { compact: true })}
                </Typography>
                <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.72)', mt: 0.5 }}>
                  Held across {metrics.totalAccounts || 0} bank accounts
                </Typography>
              </Box>
              <Stack direction="row" spacing={{ xs: 3, md: 5 }}>
                <Box>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.7)', letterSpacing: '0.06em' }}>
                    TOTAL CUSTOMERS
                  </Typography>
                  <Typography variant="h5" sx={{ mt: 0.5, fontWeight: 800 }}>
                    {metrics.totalCustomers || 0}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.7)', letterSpacing: '0.06em' }}>
                    TOTAL ACCOUNTS
                  </Typography>
                  <Typography variant="h5" sx={{ mt: 0.5, fontWeight: 800 }}>
                    {metrics.totalAccounts || 0}
                  </Typography>
                </Box>
              </Stack>
            </Stack>

            <Divider sx={{ my: 2.5, borderColor: 'rgba(255,255,255,0.14)' }} />

            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
              <Chip label={`${metrics.openFraudAlerts || 0} open fraud alerts`} sx={chipOnGradient} />
              <Chip label={`${metrics.pendingKyc || 0} pending KYC`} sx={chipOnGradient} />
              <Chip label={`${metrics.pendingLoans || 0} pending loans`} sx={chipOnGradient} />
              <Chip label={`${metrics.blockedAccounts || 0} blocked accounts`} sx={chipOnGradient} />
            </Stack>
          </Box>
        </Grid>

        {/* Primary KPIs */}
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Total Customers" value={metrics.totalCustomers || 0} icon={GroupsIcon} accent={brand.blue} footer="retail customers" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Total Deposits" value={formatINR(metrics.totalDeposits || 0, { compact: true })} icon={PaymentsIcon} accent={brand.green} footer="across all accounts" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Total Accounts" value={metrics.totalAccounts || 0} icon={AccountBalanceWalletIcon} accent={brand.gold} footer="savings & current" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Open Fraud Alerts" value={metrics.openFraudAlerts || 0} icon={GppMaybeIcon} accent={brand.red} footer="need investigation" loading={loading} />
        </Grid>

        {/* Secondary KPIs */}
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Total Employees" value={metrics.totalEmployees || 0} icon={PeopleAltIcon} accent={brand.blue} footer="bank staff" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Pending KYC" value={metrics.pendingKyc || 0} icon={VerifiedUserIcon} accent={brand.gold} footer="awaiting review" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Pending Loans" value={metrics.pendingLoans || 0} icon={SavingsIcon} accent="#8E63E8" footer="applications in queue" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Blocked Accounts" value={metrics.blockedAccounts || 0} icon={BlockIcon} accent={brand.red} footer="frozen or blocked" loading={loading} />
        </Grid>

        {/* Deposits vs withdrawals */}
        <Grid item xs={12} lg={7}>
          <SectionCard title="Deposits vs withdrawals (6 months)" subtitle="Credits and debits by month">
            <Box sx={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={series} margin={{ left: 8, right: 16, top: 8 }}>
                  <CartesianGrid vertical={false} stroke={brand.border} />
                  <XAxis dataKey="month" fontSize={12} stroke={brand.slate} />
                  <YAxis tickFormatter={(v) => `${v / 1000}k`} fontSize={12} stroke={brand.slate} />
                  <RTooltip formatter={(v) => formatINR(v, { decimals: 0 })} />
                  <Legend />
                  <Bar dataKey="credits" name="Credits" fill={brand.green} radius={[6, 6, 0, 0]} barSize={20} />
                  <Bar dataKey="debits" name="Debits" fill={brand.red} radius={[6, 6, 0, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </SectionCard>
        </Grid>

        {/* Spend by category */}
        <Grid item xs={12} lg={5}>
          <SectionCard title="Spend by category" subtitle="Debit value by category">
            <Box sx={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byCategory} dataKey="value" nameKey="name" innerRadius={62} outerRadius={100} paddingAngle={2}>
                    {byCategory.map((entry, i) => (
                      <Cell key={entry.name} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <RTooltip formatter={(v) => formatINR(v, { decimals: 0 })} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </Box>
          </SectionCard>
        </Grid>

        {/* Recent audit activity */}
        <Grid item xs={12} lg={6}>
          <SectionCard title="Recent audit activity" subtitle="Latest privileged actions" noPadding>
            <List sx={{ py: 0 }}>
              {auditLogs.map((log, idx) => (
                <Box key={log.id}>
                  <ListItem sx={{ px: 2.5, py: 1.5, alignItems: 'flex-start' }}>
                    <Box
                      sx={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        mt: 0.75,
                        mr: 1.5,
                        flexShrink: 0,
                        bgcolor: SEVERITY_COLOR[log.severity] || brand.slate,
                      }}
                    />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="body2" fontWeight={700}>
                        {log.actor}
                        <Typography component="span" variant="caption" color="text.secondary">
                          {' '}· {log.role}
                        </Typography>
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                        <strong>{log.action}</strong> — {log.target}
                      </Typography>
                    </Box>
                    <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap', ml: 1 }}>
                      {timeAgo(log.timestamp)}
                    </Typography>
                  </ListItem>
                  {idx < auditLogs.length - 1 && <Divider component="li" />}
                </Box>
              ))}
              {!loading && auditLogs.length === 0 && (
                <ListItem sx={{ px: 2.5, py: 3 }}>
                  <Typography variant="body2" color="text.secondary">No recent audit activity.</Typography>
                </ListItem>
              )}
            </List>
          </SectionCard>
        </Grid>

        {/* Fraud alerts */}
        <Grid item xs={12} lg={6}>
          <SectionCard
            title="Fraud alerts"
            subtitle="Suspicious activity flagged"
            action={<Button size="small" onClick={() => navigate('/admin/fraud')}>View all</Button>}
            noPadding
          >
            <List sx={{ py: 0 }}>
              {fraudAlerts.slice(0, 6).map((alert, idx) => (
                <Box key={alert.id}>
                  <ListItem sx={{ px: 2.5, py: 1.5 }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Typography variant="body2" fontWeight={700}>{alert.txnRef}</Typography>
                        <Chip size="small" label={alert.riskScore} color={riskBand(alert.riskScore)} />
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        {alert.customerName} · {formatINR(alert.amount, { decimals: 0 })}
                      </Typography>
                    </Box>
                    <Button size="small" variant="outlined" onClick={() => navigate('/admin/fraud')}>
                      Investigate
                    </Button>
                  </ListItem>
                  {idx < Math.min(fraudAlerts.length, 6) - 1 && <Divider component="li" />}
                </Box>
              ))}
              {!loading && fraudAlerts.length === 0 && (
                <ListItem sx={{ px: 2.5, py: 3 }}>
                  <Typography variant="body2" color="text.secondary">No fraud alerts.</Typography>
                </ListItem>
              )}
            </List>
          </SectionCard>
        </Grid>
      </Grid>
    </Box>
  );
}
