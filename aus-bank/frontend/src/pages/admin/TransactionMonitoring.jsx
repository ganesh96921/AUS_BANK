import { useEffect, useMemo, useState } from 'react';
import { Box, Chip, Grid, MenuItem, TextField, Typography } from '@mui/material';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import PaymentsIcon from '@mui/icons-material/Payments';
import SouthWestIcon from '@mui/icons-material/SouthWest';
import NorthEastIcon from '@mui/icons-material/NorthEast';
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
import SectionCard from '../../components/SectionCard';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatINR, formatDateTime } from '../../utils/format';

const CHANNELS = ['ALL', 'UPI', 'NEFT', 'IMPS', 'RTGS', 'Card', 'BillPay', 'ATM', 'AutoDebit', 'Internal'];
const TYPES = ['ALL', 'Credit', 'Debit'];
const LARGE_TXN = 100000;
const CHART_COLORS = [brand.blue, brand.green, brand.gold, '#8E63E8', brand.red];

export default function TransactionMonitoring() {
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState([]);
  const [channel, setChannel] = useState('ALL');
  const [type, setType] = useState('ALL');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getAdminTransactions({ channel, type })
      .then((res) => active && setRows(res))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [channel, type]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) => r.description.toLowerCase().includes(q) || r.customerName.toLowerCase().includes(q),
    );
  }, [rows, search]);

  const stats = useMemo(() => {
    const credits = filtered.filter((r) => r.type === 'Credit').reduce((s, r) => s + r.amount, 0);
    const debits = filtered.filter((r) => r.type === 'Debit').reduce((s, r) => s + r.amount, 0);
    return { count: filtered.length, total: credits + debits, credits, debits };
  }, [filtered]);

  const chartData = useMemo(() => {
    const buckets = {};
    filtered.forEach((r) => {
      buckets[r.channel] = (buckets[r.channel] || 0) + r.amount;
    });
    return Object.entries(buckets)
      .map(([name, value]) => ({ name, value: Math.round(value) }))
      .sort((a, b) => b.value - a.value);
  }, [filtered]);

  // Row highlight: extend cell content over the table cell padding so a
  // high-value row reads as a single warning-tinted band.
  const cellBox = (row) => ({
    mx: -2,
    my: -0.75,
    px: 2,
    py: 0.75,
    bgcolor: row.amount >= LARGE_TXN ? `${brand.gold}0F` : 'transparent',
  });

  const columns = [
    {
      field: 'date',
      header: 'Date',
      minWidth: 170,
      render: (row) => (
        <Box sx={cellBox(row)}>
          <Typography variant="body2">{formatDateTime(row.date)}</Typography>
        </Box>
      ),
    },
    {
      field: 'customerName',
      header: 'Customer',
      minWidth: 170,
      render: (row) => (
        <Box sx={cellBox(row)}>
          <Typography variant="body2" fontWeight={600}>
            {row.customerName}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'description',
      header: 'Description',
      minWidth: 220,
      render: (row) => (
        <Box sx={cellBox(row)}>
          <Typography variant="body2" color="text.secondary">
            {row.description}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'channel',
      header: 'Channel',
      minWidth: 110,
      render: (row) => (
        <Box sx={cellBox(row)}>
          <Chip size="small" label={row.channel} variant="outlined" />
        </Box>
      ),
    },
    {
      field: 'type',
      header: 'Type',
      align: 'center',
      minWidth: 100,
      render: (row) => (
        <Box sx={cellBox(row)}>
          <Chip
            size="small"
            label={row.type}
            color={row.type === 'Credit' ? 'success' : 'error'}
            variant="outlined"
          />
        </Box>
      ),
    },
    {
      field: 'amount',
      header: 'Amount',
      align: 'right',
      minWidth: 150,
      render: (row) => (
        <Box sx={cellBox(row)}>
          <Typography
            variant="body2"
            fontWeight={700}
            color={row.type === 'Credit' ? 'success.main' : 'error.main'}
          >
            {row.type === 'Credit' ? '+' : '−'} {formatINR(row.amount)}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'balanceAfter',
      header: 'Balance after',
      align: 'right',
      minWidth: 150,
      render: (row) => (
        <Box sx={cellBox(row)}>
          <Typography variant="body2" color="text.secondary">
            {formatINR(row.balanceAfter)}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'status',
      header: 'Status',
      align: 'center',
      render: (row) => (
        <Box sx={cellBox(row)}>
          <StatusChip status={row.status} />
        </Box>
      ),
    },
    {
      field: 'reference',
      header: 'Reference',
      minWidth: 150,
      render: (row) => (
        <Box sx={cellBox(row)}>
          <Typography variant="body2" sx={{ fontFamily: 'monospace', fontSize: 12 }}>
            {row.reference}
          </Typography>
        </Box>
      ),
    },
  ];

  return (
    <Box className="aus-fade-in">
      <PageHeader title="Transaction Monitoring" subtitle="Real-time view of all channels and volumes" />

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Transactions"
            value={stats.count}
            icon={ReceiptLongIcon}
            accent={brand.blue}
            footer="records loaded"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Total value"
            value={formatINR(stats.total, { decimals: 0 })}
            icon={PaymentsIcon}
            accent={brand.navy}
            footer="across all channels"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Credits"
            value={formatINR(stats.credits, { decimals: 0 })}
            icon={SouthWestIcon}
            accent={brand.green}
            footer="money in"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Debits"
            value={formatINR(stats.debits, { decimals: 0 })}
            icon={NorthEastIcon}
            accent={brand.red}
            footer="money out"
            loading={loading}
          />
        </Grid>

        <Grid item xs={12}>
          <SectionCard title="Filters" subtitle="Slice the transaction stream" sx={{ height: 'auto' }}>
            <Grid container spacing={2}>
              <Grid item xs={12} md={5}>
                <TextField
                  label="Search"
                  placeholder="Search description or customer"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </Grid>
              <Grid item xs={6} md={3}>
                <TextField select label="Channel" value={channel} onChange={(e) => setChannel(e.target.value)}>
                  {CHANNELS.map((c) => (
                    <MenuItem key={c} value={c}>
                      {c === 'ALL' ? 'All channels' : c}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={6} md={4}>
                <TextField select label="Type" value={type} onChange={(e) => setType(e.target.value)}>
                  {TYPES.map((t) => (
                    <MenuItem key={t} value={t}>
                      {t === 'ALL' ? 'All types' : t}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>
          </SectionCard>
        </Grid>

        <Grid item xs={12}>
          <SectionCard
            title="Value by channel"
            subtitle="Aggregated transaction value per channel for the current view"
          >
            <Box sx={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ left: 8, right: 16, top: 8 }}>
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
                  <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={34}>
                    {chartData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </SectionCard>
        </Grid>

        <Grid item xs={12}>
          <SectionCard
            title="Transaction stream"
            subtitle={`${filtered.length} record${filtered.length === 1 ? '' : 's'} · rows ≥ ${formatINR(
              LARGE_TXN,
              { decimals: 0 },
            )} highlighted`}
            noPadding
          >
            <DataTable
              columns={columns}
              rows={filtered}
              loading={loading}
              emptyMessage="No transactions match the selected filters."
              maxHeight={600}
            />
          </SectionCard>
        </Grid>
      </Grid>
    </Box>
  );
}
