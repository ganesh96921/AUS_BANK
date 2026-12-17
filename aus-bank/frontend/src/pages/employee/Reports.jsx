import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Grid,
  LinearProgress,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import PaymentsIcon from '@mui/icons-material/Payments';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import SavingsIcon from '@mui/icons-material/Savings';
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
import { useSnackbar } from 'notistack';

import PageHeader from '../../components/PageHeader';
import SectionCard from '../../components/SectionCard';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatINR } from '../../utils/format';

const CHART_COLORS = [brand.navy, brand.blue, brand.green, brand.gold, '#8E63E8', brand.red, '#2E90FA', '#F27276'];

const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

export default function Reports() {
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState(null);
  const [period, setPeriod] = useState('MONTHLY');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getReports()
      .then((res) => {
        if (active) setReport(res);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const byChannel = report?.byChannel || [];
  const byCategory = report?.byCategory || [];
  const totals = report?.totals || {};

  const channelTotal = useMemo(
    () => byChannel.reduce((s, c) => s + (c.value || 0), 0),
    [byChannel],
  );

  const handleDownload = () => {
    const header = ['Channel', 'Value', 'Share %'];
    const lines = [header.join(',')];
    byChannel.forEach((c) => {
      const share = channelTotal ? ((c.value / channelTotal) * 100).toFixed(2) : '0.00';
      lines.push([c.name, c.value, share].map(escapeCsv).join(','));
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'report.csv';
    link.click();
    URL.revokeObjectURL(url);
    enqueueSnackbar('Report downloaded', { variant: 'success' });
  };

  const shareColumns = [
    { field: 'name', header: 'Channel', minWidth: 140 },
    {
      field: 'value',
      header: 'Value',
      align: 'right',
      minWidth: 150,
      render: (row) => (
        <Typography variant="body2" fontWeight={700}>
          {formatINR(row.value, { decimals: 0 })}
        </Typography>
      ),
    },
    {
      field: 'share',
      header: 'Transactions / Share',
      minWidth: 220,
      render: (row) => {
        const share = channelTotal ? (row.value / channelTotal) * 100 : 0;
        return (
          <Stack spacing={0.5}>
            <Typography variant="caption" color="text.secondary">
              {share.toFixed(1)}% of value
            </Typography>
            <LinearProgress variant="determinate" value={share} sx={{ height: 6, borderRadius: 3 }} />
          </Stack>
        );
      },
    },
  ];

  return (
    <Box className="aus-fade-in">
      <PageHeader
        title="Reports"
        subtitle="Operational and portfolio reporting"
        action={
          <Button variant="outlined" startIcon={<DownloadIcon />} onClick={handleDownload} disabled={loading || byChannel.length === 0}>
            Download report
          </Button>
        }
      />

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Transactions processed"
            value={totals.transactionCount ?? 0}
            icon={ReceiptLongIcon}
            accent={brand.blue}
            footer="all channels"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Total value processed"
            value={formatINR(totals.totalValue || 0, { decimals: 0 })}
            icon={PaymentsIcon}
            accent={brand.navy}
            footer="aggregate throughput"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Loan book"
            value={formatINR(totals.loanBook || 0, { decimals: 0 })}
            icon={AccountBalanceIcon}
            accent={brand.gold}
            footer="principal outstanding"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Total deposits"
            value={formatINR(totals.deposits || 0, { decimals: 0 })}
            icon={SavingsIcon}
            accent={brand.green}
            footer="branch deposits"
            loading={loading}
          />
        </Grid>

        <Grid item xs={12}>
          <SectionCard
            title="Reporting period"
            subtitle="Cosmetic selector for the charts below"
            action={
              <ToggleButtonGroup
                size="small"
                exclusive
                value={period}
                onChange={(_, v) => v && setPeriod(v)}
              >
                <ToggleButton value="DAILY">Daily</ToggleButton>
                <ToggleButton value="WEEKLY">Weekly</ToggleButton>
                <ToggleButton value="MONTHLY">Monthly</ToggleButton>
              </ToggleButtonGroup>
            }
            sx={{ height: 'auto' }}
          >
            <Typography variant="body2" color="text.secondary">
              Showing {period.toLowerCase()} channel distribution and category performance.
            </Typography>
          </SectionCard>
        </Grid>

        <Grid item xs={12} md={5}>
          <SectionCard title="Value by channel" subtitle={`${period.charAt(0)}${period.slice(1).toLowerCase()} distribution`}>
            <Box sx={{ height: 320 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={byChannel}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={2}
                  >
                    {byChannel.map((entry, i) => (
                      <Cell key={entry.name} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <RTooltip formatter={(v) => formatINR(v, { decimals: 0 })} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </Box>
          </SectionCard>
        </Grid>

        <Grid item xs={12} md={7}>
          <SectionCard title="Debit value by category" subtitle={`${period.charAt(0)}${period.slice(1).toLowerCase()} category performance`}>
            <Box sx={{ height: 320 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byCategory} margin={{ left: 8, right: 16, top: 8 }} layout="vertical">
                  <CartesianGrid horizontal={false} stroke={brand.border} />
                  <XAxis type="number" tickFormatter={(v) => `${v / 1000}k`} fontSize={12} stroke={brand.slate} />
                  <YAxis type="category" dataKey="name" width={110} fontSize={12} stroke={brand.slate} />
                  <RTooltip formatter={(v) => formatINR(v, { decimals: 0 })} />
                  <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={18} fill={brand.blue} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </SectionCard>
        </Grid>

        <Grid item xs={12}>
          <SectionCard title="Channel summary" subtitle="Share of processed value" noPadding>
            <DataTable
              columns={shareColumns}
              rows={byChannel}
              loading={loading}
              pageable={false}
              emptyMessage="No channel data available."
            />
          </SectionCard>
        </Grid>
      </Grid>
    </Box>
  );
}
