import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Divider,
  Grid,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material';
import GroupsIcon from '@mui/icons-material/Groups';
import HowToRegIcon from '@mui/icons-material/HowToReg';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import ApprovalIcon from '@mui/icons-material/Approval';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts';

import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import SectionCard from '../../components/SectionCard';
import StatusChip from '../../components/StatusChip';
import EmptyState from '../../components/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatINR, formatDate, timeAgo } from '../../utils/format';

const SEVERITY_COLOR = {
  LOW: brand.slate,
  MEDIUM: brand.gold,
  HIGH: brand.red,
  CRITICAL: brand.navyDeep,
};

const CHART_COLORS = [brand.blue, brand.green, brand.gold, '#8E63E8', brand.red, '#2E90FA'];

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState(null);
  const [activity, setActivity] = useState([]);
  const [kycQueue, setKycQueue] = useState([]);
  const [loanQueue, setLoanQueue] = useState([]);
  const [approvals, setApprovals] = useState([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([api.getEmployeeOverview(), api.getApprovals()])
      .then(([overview, appr]) => {
        if (!active) return;
        setMetrics(overview.metrics);
        setActivity(overview.recentActivity || []);
        setKycQueue(overview.kycQueue || []);
        setLoanQueue(overview.loanQueue || []);
        setApprovals(appr || []);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const loanChart = useMemo(() => {
    const buckets = {};
    loanQueue.forEach((loan) => {
      buckets[loan.type] = (buckets[loan.type] || 0) + loan.principal;
    });
    return Object.entries(buckets).map(([name, value]) => ({ name, value }));
  }, [loanQueue]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const today = formatDate(new Date().toISOString());
  const pendingApprovalList = approvals.slice(0, 5);

  return (
    <Box className="aus-fade-in">
      <PageHeader
        title="Branch Operations"
        subtitle={`${greeting}, ${user?.fullName?.split(' ')[0] || 'there'} · ${today}`}
        action={
          <>
            <Button variant="outlined" startIcon={<VerifiedUserIcon />} onClick={() => navigate('/employee/kyc')}>
              KYC Review
            </Button>
            <Button variant="contained" startIcon={<ApprovalIcon />} onClick={() => navigate('/employee/approvals')}>
              Approvals
            </Button>
          </>
        }
      />

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={6} lg={2.4}>
          <StatCard
            label="Total Customers"
            value={metrics?.totalCustomers ?? 0}
            icon={GroupsIcon}
            accent={brand.blue}
            footer="onboarded"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={2.4}>
          <StatCard
            label="Active Customers"
            value={metrics?.activeCustomers ?? 0}
            icon={HowToRegIcon}
            accent={brand.green}
            footer="in good standing"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={2.4}>
          <StatCard
            label="Pending KYC"
            value={metrics?.pendingKyc ?? 0}
            icon={VerifiedUserIcon}
            accent={brand.gold}
            footer="awaiting review"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={2.4}>
          <StatCard
            label="Pending Approvals"
            value={metrics?.pendingApprovals ?? 0}
            icon={ApprovalIcon}
            accent={brand.red}
            footer="need sign-off"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={2.4}>
          <StatCard
            label="Total Deposits"
            value={formatINR(metrics?.totalDeposits || 0, { decimals: 0 })}
            icon={AccountBalanceIcon}
            accent={brand.navy}
            footer="branch-wide"
            loading={loading}
          />
        </Grid>

        <Grid item xs={12}>
          <SectionCard title="Loan applications in the pipeline" subtitle="Requested principal by loan type">
            {loanChart.length === 0 ? (
              <EmptyState title="No loans in the pipeline" description="New applications will appear here for review." />
            ) : (
              <Box sx={{ height: 280 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={loanChart} margin={{ left: 8, right: 16, top: 8 }}>
                    <CartesianGrid vertical={false} stroke={brand.border} />
                    <XAxis dataKey="name" fontSize={12} stroke={brand.slate} />
                    <YAxis tickFormatter={(v) => `${v / 100000}L`} fontSize={12} stroke={brand.slate} />
                    <RTooltip formatter={(v) => formatINR(v, { decimals: 0 })} />
                    <Bar dataKey="value" radius={[8, 8, 0, 0]} barSize={48}>
                      {loanChart.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            )}
          </SectionCard>
        </Grid>

        <Grid item xs={12} md={6}>
          <SectionCard
            title="KYC queue"
            subtitle="Documents waiting for verification"
            action={
              <Button size="small" onClick={() => navigate('/employee/kyc')}>
                Open queue
              </Button>
            }
            noPadding
          >
            <List sx={{ py: 0 }}>
              {kycQueue.slice(0, 5).map((doc, idx) => (
                <Box key={doc.id}>
                  <ListItem
                    sx={{ px: 2.5, py: 1.5 }}
                    secondaryAction={
                      <Stack direction="row" spacing={1} alignItems="center">
                        <StatusChip status={doc.status} />
                        <Button size="small" variant="outlined" onClick={() => navigate('/employee/kyc')}>
                          Review
                        </Button>
                      </Stack>
                    }
                  >
                    <ListItemText
                      primary={
                        <Typography variant="body2" fontWeight={700}>
                          {doc.customerName}
                        </Typography>
                      }
                      secondary={
                        <Typography variant="caption" color="text.secondary">
                          {doc.docType} · {timeAgo(doc.uploadedAt)}
                        </Typography>
                      }
                    />
                  </ListItem>
                  {idx < Math.min(kycQueue.length, 5) - 1 && <Divider component="li" />}
                </Box>
              ))}
              {!loading && kycQueue.length === 0 && (
                <ListItem sx={{ px: 2.5, py: 3 }}>
                  <ListItemText primary="No documents waiting for verification." />
                </ListItem>
              )}
            </List>
          </SectionCard>
        </Grid>

        <Grid item xs={12} md={6}>
          <SectionCard
            title="Pending approvals"
            subtitle="High-value items requiring authorisation"
            action={
              <Button size="small" onClick={() => navigate('/employee/approvals')}>
                Open queue
              </Button>
            }
            noPadding
          >
            <List sx={{ py: 0 }}>
              {pendingApprovalList.map((item, idx) => (
                <Box key={item.id}>
                  <ListItem
                    sx={{ px: 2.5, py: 1.5 }}
                    secondaryAction={
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Typography variant="body2" fontWeight={700}>
                          {formatINR(item.amount, { decimals: 0 })}
                        </Typography>
                        <Button size="small" variant="outlined" onClick={() => navigate('/employee/approvals')}>
                          Process
                        </Button>
                      </Stack>
                    }
                  >
                    <ListItemText
                      primary={
                        <Typography variant="body2" fontWeight={700}>
                          {item.party}
                        </Typography>
                      }
                      secondary={
                        <Typography variant="caption" color="text.secondary">
                          {item.title} · {timeAgo(item.createdAt)}
                        </Typography>
                      }
                    />
                  </ListItem>
                  {idx < pendingApprovalList.length - 1 && <Divider component="li" />}
                </Box>
              ))}
              {!loading && pendingApprovalList.length === 0 && (
                <ListItem sx={{ px: 2.5, py: 3 }}>
                  <ListItemText primary="No approvals pending." />
                </ListItem>
              )}
            </List>
          </SectionCard>
        </Grid>

        <Grid item xs={12}>
          <SectionCard title="Recent activity" subtitle="Latest actions across the branch" noPadding>
            <List sx={{ py: 0 }}>
              {activity.map((entry, idx) => (
                <Box key={entry.id}>
                  <ListItem sx={{ px: 2.5, py: 1.5 }}>
                    <Box
                      sx={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        bgcolor: SEVERITY_COLOR[entry.severity] || brand.slate,
                        mr: 2,
                        flexShrink: 0,
                      }}
                    />
                    <ListItemText
                      primary={
                        <Typography variant="body2" fontWeight={600}>
                          {entry.actor} · {entry.action}
                        </Typography>
                      }
                      secondary={
                        <Typography variant="caption" color="text.secondary">
                          {entry.target}
                        </Typography>
                      }
                    />
                    <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap', ml: 2 }}>
                      {timeAgo(entry.timestamp)}
                    </Typography>
                  </ListItem>
                  {idx < activity.length - 1 && <Divider component="li" />}
                </Box>
              ))}
              {!loading && activity.length === 0 && (
                <ListItem sx={{ px: 2.5, py: 3 }}>
                  <ListItemText primary="No recent activity." />
                </ListItem>
              )}
            </List>
          </SectionCard>
        </Grid>
      </Grid>
    </Box>
  );
}
