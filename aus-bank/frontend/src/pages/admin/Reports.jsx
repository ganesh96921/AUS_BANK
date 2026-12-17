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
import { useSnackbar } from 'notistack';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts';

import PageHeader from '../../components/PageHeader';
import SectionCard from '../../components/SectionCard';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatINR } from '../../utils/format';

const PERIODS = ['Daily', 'Weekly', 'Monthly'];
const CHART_COLORS = [brand.blue, brand.green, brand.gold, '#8E63E8', brand.red, '#2E90FA', brand.slate];

const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

export default function Reports() {
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('Monthly');
  const [reports, setReports] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getReports()
      .then((res) => active && setReports(res))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const byChannel = reports?.byChannel || [];
  const byCategory = reports?.byCategory || [];
  const totals = reports?.totals || {};

  const channelTotal = useMemo(
    () => byChannel.reduce((s, c) => s + c.value, 0),
    [byChannel],
  );

  const summaryRows = useMemo(
    () =>
      byChannel
        .map((c) => ({
          ...c,
          share: channelTotal ? (c.value / channelTotal) * 100 : 0,
        }))
        .sort((a, b) => b.value - a.value),
    [byChannel, channelTotal],
  );

  const trendData = useMemo(
    () =>
      [...byCategory]
        .sort((a, b) => b.value - a.value)
        .map((c) => ({ name: c.name, value: Math.round(c.value) })),
    [byCategory],
  );

  const handleDownload = () => {
    const header = ['Channel', 'Value', 'Share %'];
    const lines = [header.join(',')];
    summaryRows.forEach((r) => {
      lines.push([r.name, r.value, r.share.toFixed(1)].map(escapeCsv).join(','));
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'bank-reports.csv';
    link.click();
    URL.revokeObjectURL(url);
    enqueueSnackbar('Report downloaded', { variant: 'success' });
  };

  const columns = [
    {
      field: 'name',
      header: 'Channel',
      minWidth: 160,
      render: (row) => (
        <Typography variant="body2" fontWeight={600}>
          {row.name}
        </Typography>
      ),
    },
    {
      field: 'value',
      header: 'Value',
      align: 'right',
      minWidth: 160,
      render: (row) => formatINR(row.value, { decimals: 0 }),
    },
    {
      field: 'share',
      header: 'Share %',
      minWidth: 220,
      render: (row) => (
        <Stack direction="row" spacing={1.5} alignItems="center">
          <LinearProgress
            variant="determinate"
            value={row.share}
            sx={{ flex: 1, height: 8, borderRadius: 4 }}
          />
          <Typography variant="body2" sx={{ minWidth: 48, textAlign: 'right' }}>
            {row.share.toFixed(1)}%
          </Typography>
        </Stack>
      ),
    },
  ];

  return (
    <Box className="aus-fade-in">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Bank-wide performance and compliance analytics"
        action={
          <>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={period}
              onChange={(_, v) => v && setPeriod(v)}
            >
              {PERIODS.map((p) => (
                <ToggleButton key={p} value={p} sx={{ textTransform: 'none', px: 2 }}>
                  {p}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <Button
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={handleDownload}
              disabled={loading || summaryRows.length === 0}
            >
              Download
            </Button>
          </>
        }
      />

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Transactions"
            value={totals.transactionCount || 0}
            icon={ReceiptLongIcon}
            accent={brand.blue}
            footer="processed all-time"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Total value processed"
            value={formatINR(totals.totalValue || 0, { decimals: 0 })}
            icon={PaymentsIcon}
            accent={brand.navy}
            footer="across all channels"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Loan book"
            value={formatINR(totals.loanBook || 0, { decimals: 0 })}
            icon={AccountBalanceIcon}
            accent={brand.gold}
            footer="total principal"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Total deposits"
            value={formatINR(totals.deposits || 0, { decimals: 0 })}
            icon={SavingsIcon}
            accent={brand.green}
            footer="customer balances"
            loading={loading}
          />
        </Grid>

        <Grid item xs={12} md={6}>
          <SectionCard title="Value by channel" subtitle="Distribution of transaction value">
            <Box sx={{ height: 320 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={byChannel}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={70}
                    outerRadius={110}
                    paddingAngle={2}
                  >
                    {byChannel.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <RTooltip formatter={(v) => formatINR(v, { decimals: 0 })} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </Box>
          </SectionCard>
        </Grid>

        <Grid item xs={12} md={6}>
          <SectionCard title="Top categories" subtitle="Debit value by spending category">
            <Box sx={{ height: 320 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendData} layout="vertical" margin={{ left: 8, right: 24 }}>
                  <CartesianGrid horizontal={false} stroke={brand.border} />
                  <XAxis
                    type="number"
                    tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                    fontSize={12}
                    stroke={brand.slate}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={110}
                    fontSize={12}
                    stroke={brand.slate}
                    tickLine={false}
                  />
                  <RTooltip formatter={(v) => formatINR(v, { decimals: 0 })} />
                  <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={18}>
                    {trendData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </SectionCard>
        </Grid>

        <Grid item xs={12}>
          <SectionCard title="Volume trend" subtitle="Category volume ordered by value">
            <Box sx={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData} margin={{ left: 8, right: 24, top: 8 }}>
                  <CartesianGrid vertical={false} stroke={brand.border} />
                  <XAxis dataKey="name" fontSize={12} stroke={brand.slate} tickLine={false} />
                  <YAxis
                    tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                    fontSize={12}
                    stroke={brand.slate}
                    tickLine={false}
                    axisLine={false}
                  />
                  <RTooltip formatter={(v) => formatINR(v, { decimals: 0 })} />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke={brand.blue}
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: brand.blue }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </Box>
          </SectionCard>
        </Grid>

        <Grid item xs={12}>
          <SectionCard title="Channel summary" subtitle="Share of total transaction value" noPadding>
            <DataTable
              columns={columns}
              rows={summaryRows}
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
