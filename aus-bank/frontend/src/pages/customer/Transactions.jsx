import { useEffect, useState } from 'react';
import { Box, Button, Chip, Grid, MenuItem, Stack, TextField, Typography } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import NorthEastIcon from '@mui/icons-material/NorthEast';
import SouthWestIcon from '@mui/icons-material/SouthWest';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import { useSnackbar } from 'notistack';

import PageHeader from '../../components/PageHeader';
import SectionCard from '../../components/SectionCard';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatINR, formatDateTime, maskAccount } from '../../utils/format';

const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

export default function Transactions() {
  const { customerId } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const [accounts, setAccounts] = useState([]);
  const [items, setItems] = useState([]);
  const [totals, setTotals] = useState({ credits: 0, debits: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('ALL');
  const [accountId, setAccountId] = useState('ALL');

  useEffect(() => {
    let active = true;
    api.getAccounts(customerId).then((res) => {
      if (active) setAccounts(res.accounts);
    });
    return () => {
      active = false;
    };
  }, [customerId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getTransactions(customerId, { search, type, accountId })
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setTotals(res.totals);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [customerId, search, type, accountId]);

  const handleExport = () => {
    const header = ['Date', 'Description', 'Category', 'Channel', 'Type', 'Amount', 'Balance After', 'Status', 'Reference'];
    const lines = [header.join(',')];
    items.forEach((t) => {
      lines.push(
        [
          formatDateTime(t.date),
          t.description,
          t.category,
          t.channel,
          t.type,
          t.amount,
          t.balanceAfter,
          t.status,
          t.reference,
        ]
          .map(escapeCsv)
          .join(','),
      );
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'transactions.csv';
    link.click();
    URL.revokeObjectURL(url);
    enqueueSnackbar('Statement exported', { variant: 'success' });
  };

  const netFlow = totals.credits - totals.debits;

  const columns = [
    {
      field: 'description',
      header: 'Transaction',
      minWidth: 280,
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
              flexShrink: 0,
            }}
          >
            {row.type === 'Credit' ? <SouthWestIcon fontSize="small" /> : <NorthEastIcon fontSize="small" />}
          </Box>
          <Box sx={{ minWidth: 0 }}>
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
      field: 'channel',
      header: 'Channel',
      minWidth: 120,
      render: (row) => <Chip size="small" label={row.channel} variant="outlined" />,
    },
    {
      field: 'amount',
      header: 'Amount',
      align: 'right',
      minWidth: 140,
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
      field: 'balanceAfter',
      header: 'Balance after',
      align: 'right',
      minWidth: 150,
      render: (row) => (
        <Typography variant="body2" color="text.secondary">
          {formatINR(row.balanceAfter)}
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
        title="Transactions"
        subtitle="Debit, credit and transfer history"
        action={
          <Button variant="outlined" startIcon={<DownloadIcon />} onClick={handleExport} disabled={loading || items.length === 0}>
            Download CSV
          </Button>
        }
      />

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={4}>
          <StatCard
            label="Total Credits"
            value={formatINR(totals.credits || 0, { decimals: 0 })}
            icon={TrendingUpIcon}
            accent={brand.green}
            footer="money in"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={4}>
          <StatCard
            label="Total Debits"
            value={formatINR(totals.debits || 0, { decimals: 0 })}
            icon={TrendingDownIcon}
            accent={brand.red}
            footer="money out"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={4}>
          <StatCard
            label="Net Flow"
            value={formatINR(netFlow, { decimals: 0 })}
            icon={netFlow >= 0 ? TrendingUpIcon : TrendingDownIcon}
            accent={netFlow >= 0 ? brand.green : brand.red}
            footer="credits − debits"
            loading={loading}
          />
        </Grid>

        <Grid item xs={12}>
          <SectionCard title="Filters" subtitle="Refine the transaction ledger" sx={{ height: 'auto' }}>
            <Grid container spacing={2}>
              <Grid item xs={12} md={6}>
                <TextField
                  label="Search"
                  placeholder="Search by description or category"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField select label="Type" value={type} onChange={(e) => setType(e.target.value)}>
                  <MenuItem value="ALL">All</MenuItem>
                  <MenuItem value="Credit">Credit</MenuItem>
                  <MenuItem value="Debit">Debit</MenuItem>
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField select label="Account" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                  <MenuItem value="ALL">All</MenuItem>
                  {accounts.map((acc) => (
                    <MenuItem key={acc.id} value={acc.id}>
                      {(acc.type === 'SAVINGS' ? 'Savings' : 'Current')} {maskAccount(acc.accountNumber)}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>
          </SectionCard>
        </Grid>

        <Grid item xs={12}>
          <SectionCard title="Transaction history" subtitle={`${items.length} record${items.length === 1 ? '' : 's'}`} noPadding>
            <DataTable
              columns={columns}
              rows={items}
              loading={loading}
              emptyMessage="No transactions match your filters."
              maxHeight={560}
            />
          </SectionCard>
        </Grid>
      </Grid>
    </Box>
  );
}
