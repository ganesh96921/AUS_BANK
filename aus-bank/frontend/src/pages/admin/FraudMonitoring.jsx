import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  List,
  ListItem,
  MenuItem,
  Select,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import GppMaybeIcon from '@mui/icons-material/GppMaybe';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import VisibilityIcon from '@mui/icons-material/Visibility';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts';
import { useSnackbar } from 'notistack';

import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import SectionCard from '../../components/SectionCard';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatINR, maskAccount, timeAgo } from '../../utils/format';

const band = (score) => (score >= 80 ? 'error' : score >= 60 ? 'warning' : 'success');
const bandColor = (score) => (score >= 80 ? brand.red : score >= 60 ? brand.gold : brand.green);

const RECOMMENDED = [
  'Verify the customer identity against KYC records.',
  'Review the last 30 days of account activity.',
  'Contact the customer to confirm the transaction.',
  'If unresolved, freeze the account and file an STR.',
  'Record the final decision in the audit log.',
];

export default function FraudMonitoring() {
  const { enqueueSnackbar } = useSnackbar();
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState({ open: false, alert: null });

  const loadAlerts = () => {
    setLoading(true);
    api
      .getFraudAlerts()
      .then((rows) => setAlerts(rows))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAlerts();
  }, []);

  const stats = useMemo(
    () => ({
      open: alerts.filter((a) => a.status === 'OPEN').length,
      reviewing: alerts.filter((a) => a.status === 'REVIEWING').length,
      cleared: alerts.filter((a) => a.status === 'CLEARED').length,
      highest: alerts.reduce((max, a) => Math.max(max, a.riskScore || 0), 0),
    }),
    [alerts],
  );

  const handleStatus = async (row, status) => {
    if (status === row.status) return;
    try {
      const updated = await api.setFraudStatus(row.id, status);
      setAlerts((prev) => prev.map((a) => (a.id === row.id ? { ...a, ...updated } : a)));
      enqueueSnackbar(`Alert ${row.txnRef} marked ${status.toLowerCase()}.`, { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not update the alert.', { variant: 'error' });
    }
  };

  const columns = [
    { field: 'txnRef', header: 'Txn ref', minWidth: 130 },
    { field: 'customerName', header: 'Customer', minWidth: 160 },
    {
      field: 'accountNumber',
      header: 'Account',
      minWidth: 150,
      render: (row) => <Typography variant="body2" color="text.secondary">{maskAccount(row.accountNumber)}</Typography>,
    },
    {
      field: 'amount',
      header: 'Amount',
      align: 'right',
      minWidth: 120,
      render: (row) => <Typography variant="body2" fontWeight={700}>{formatINR(row.amount, { decimals: 0 })}</Typography>,
    },
    {
      field: 'riskScore',
      header: 'Risk',
      align: 'center',
      width: 100,
      render: (row) => <Chip size="small" label={row.riskScore} color={band(row.riskScore)} />,
    },
    {
      field: 'reason',
      header: 'Reason',
      minWidth: 220,
      render: (row) => (
        <Tooltip title={row.reason}>
          <Typography variant="body2" color="text.secondary" noWrap sx={{ maxWidth: 240 }}>
            {row.reason}
          </Typography>
        </Tooltip>
      ),
    },
    { field: 'status', header: 'Status', align: 'center', render: (row) => <StatusChip status={row.status} /> },
    {
      field: 'createdAt',
      header: 'Detected',
      minWidth: 120,
      render: (row) => <Typography variant="caption" color="text.secondary">{timeAgo(row.createdAt)}</Typography>,
    },
    {
      field: 'actions',
      header: 'Actions',
      align: 'right',
      minWidth: 250,
      render: (row) => (
        <Stack direction="row" spacing={1} justifyContent="flex-end" alignItems="center">
          <Select
            size="small"
            value={row.status}
            onChange={(e) => handleStatus(row, e.target.value)}
            sx={{ minWidth: 140 }}
          >
            <MenuItem value="OPEN">Open</MenuItem>
            <MenuItem value="REVIEWING">Reviewing</MenuItem>
            <MenuItem value="CLEARED">Cleared</MenuItem>
          </Select>
          <Button size="small" startIcon={<VisibilityIcon />} onClick={() => setDetail({ open: true, alert: row })}>
            Details
          </Button>
        </Stack>
      ),
    },
  ];

  const chartData = alerts.map((a) => ({ txnRef: a.txnRef, riskScore: a.riskScore }));

  return (
    <Box className="aus-fade-in">
      <PageHeader
        title="Fraud Monitoring"
        subtitle="Risk scores and suspicious transaction activity"
        action={
          <IconButton onClick={loadAlerts} aria-label="Refresh">
            <RefreshIcon />
          </IconButton>
        }
      />

      {stats.open > 0 && (
        <Alert severity="warning" icon={<WarningAmberIcon />} sx={{ mb: 2.5 }}>
          {stats.open} alerts require immediate attention.
        </Alert>
      )}

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Open alerts" value={stats.open} icon={GppMaybeIcon} accent={brand.red} footer="awaiting triage" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Under review" value={stats.reviewing} icon={AutorenewIcon} accent={brand.gold} footer="being investigated" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Cleared" value={stats.cleared} icon={CheckCircleIcon} accent={brand.green} footer="resolved safely" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Highest risk score" value={stats.highest} icon={WarningAmberIcon} accent={brand.red} footer="out of 100" loading={loading} />
        </Grid>

        <Grid item xs={12}>
          <SectionCard title="Risk score distribution" subtitle="Score per flagged transaction">
            <Box sx={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ left: 8, right: 16, top: 8 }}>
                  <CartesianGrid vertical={false} stroke={brand.border} />
                  <XAxis dataKey="txnRef" fontSize={11} stroke={brand.slate} interval={0} angle={-20} textAnchor="end" height={60} />
                  <YAxis domain={[0, 100]} fontSize={12} stroke={brand.slate} />
                  <RTooltip formatter={(v) => [`${v} / 100`, 'Risk score']} />
                  <Bar dataKey="riskScore" radius={[6, 6, 0, 0]} barSize={28}>
                    {chartData.map((entry, i) => (
                      <Cell key={i} fill={bandColor(entry.riskScore)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </SectionCard>
        </Grid>

        <Grid item xs={12}>
          <SectionCard title="Alert queue" subtitle={`${alerts.length} flagged transactions`} contentSx={{ pt: 2 }}>
            <DataTable columns={columns} rows={alerts} loading={loading} emptyMessage="No fraud alerts at the moment." />
          </SectionCard>
        </Grid>
      </Grid>

      {/* Details dialog */}
      <Dialog open={detail.open} onClose={() => setDetail({ open: false, alert: null })} maxWidth="sm" fullWidth>
        <DialogTitle>Alert details · {detail.alert?.txnRef}</DialogTitle>
        <DialogContent>
          {detail.alert && (
            <Stack spacing={2}>
              <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" useFlexGap>
                <Chip label={`Risk ${detail.alert.riskScore}`} color={band(detail.alert.riskScore)} />
                <StatusChip status={detail.alert.status} />
                <Typography variant="body2" color="text.secondary">
                  {detail.alert.customerName} · {maskAccount(detail.alert.accountNumber)}
                </Typography>
                <Typography variant="body2" fontWeight={700}>{formatINR(detail.alert.amount, { decimals: 0 })}</Typography>
              </Stack>

              <Box>
                <Typography variant="subtitle2" fontWeight={700}>Reason</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{detail.alert.reason}</Typography>
              </Box>

              <Box>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>Recommended actions</Typography>
                <List dense disablePadding>
                  {RECOMMENDED.map((step) => (
                    <ListItem key={step} disableGutters sx={{ alignItems: 'flex-start', py: 0.5 }}>
                      <CheckCircleIcon sx={{ fontSize: 18, color: brand.green, mr: 1, mt: 0.25 }} />
                      <Typography variant="body2" color="text.secondary">{step}</Typography>
                    </ListItem>
                  ))}
                </List>
              </Box>
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetail({ open: false, alert: null })}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
