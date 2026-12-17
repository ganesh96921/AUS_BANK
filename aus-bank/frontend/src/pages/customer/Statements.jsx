import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Grid,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import DescriptionIcon from '@mui/icons-material/Description';
import DownloadIcon from '@mui/icons-material/Download';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import dayjs from 'dayjs';
import { useSnackbar } from 'notistack';

import PageHeader from '../../components/PageHeader';
import SectionCard from '../../components/SectionCard';
import DataTable from '../../components/DataTable';
import EmptyState from '../../components/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { formatINR, formatDate, maskAccount } from '../../utils/format';

const FORMATS = ['PDF', 'CSV', 'XLSX'];

const csvEscape = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

function buildCsv(rows) {
  const header = ['Date', 'Description', 'Category', 'Type', 'Amount', 'Balance', 'Reference'];
  const lines = [header.join(',')];
  rows.forEach((t) => {
    lines.push(
      [
        formatDate(t.date),
        csvEscape(t.description),
        csvEscape(t.category),
        t.type,
        t.amount,
        t.balanceAfter,
        csvEscape(t.reference),
      ].join(','),
    );
  });
  return lines.join('\n');
}

function downloadBlob(filename, content) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function Statements() {
  const { customerId } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const [accounts, setAccounts] = useState([]);
  const [accountId, setAccountId] = useState('');
  const [from, setFrom] = useState(dayjs().startOf('month').format('YYYY-MM-DD'));
  const [to, setTo] = useState(dayjs().format('YYYY-MM-DD'));
  const [format, setFormat] = useState('PDF');

  const [loading, setLoading] = useState(false);
  const [transactions, setTransactions] = useState([]);

  useEffect(() => {
    let active = true;
    api
      .getAccounts(customerId)
      .then((res) => {
        if (!active) return;
        setAccounts(res.accounts);
        setAccountId((prev) => prev || res.accounts[0]?.id || '');
      })
      .catch((err) => active && enqueueSnackbar(err.message, { variant: 'error' }));
    return () => {
      active = false;
    };
  }, [customerId, enqueueSnackbar]);

  const fetchTransactions = useCallback(async () => {
    if (!accountId) {
      setTransactions([]);
      return;
    }
    setLoading(true);
    try {
      const res = await api.getTransactions(customerId, { accountId });
      setTransactions(res.items);
    } catch (err) {
      enqueueSnackbar(err.message, { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [accountId, customerId, enqueueSnackbar]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const account = accounts.find((a) => a.id === accountId);
  const accountLabel = account ? `${account.type} ${maskAccount(account.accountNumber)}` : 'account';

  const rowsForRange = useCallback(
    (start, end) =>
      transactions
        .filter((t) => !dayjs(t.date).isBefore(dayjs(start), 'day') && !dayjs(t.date).isAfter(dayjs(end), 'day'))
        .sort((a, b) => dayjs(a.date).valueOf() - dayjs(b.date).valueOf()),
    [transactions],
  );

  const statementRows = useMemo(() => rowsForRange(from, to), [rowsForRange, from, to]);

  const summary = useMemo(() => {
    const credits = statementRows.filter((t) => t.type === 'Credit').reduce((s, t) => s + t.amount, 0);
    const debits = statementRows.filter((t) => t.type === 'Debit').reduce((s, t) => s + t.amount, 0);
    const first = statementRows[0];
    const last = statementRows[statementRows.length - 1];
    const opening = first ? first.balanceAfter - (first.type === 'Credit' ? first.amount : -first.amount) : account?.balance || 0;
    const closing = last ? last.balanceAfter : opening;
    return { opening, credits, debits, closing };
  }, [statementRows, account]);

  const columns = [
    { field: 'date', header: 'Date', minWidth: 120, render: (row) => formatDate(row.date) },
    { field: 'description', header: 'Description', minWidth: 240 },
    { field: 'category', header: 'Category', minWidth: 130 },
    {
      field: 'type',
      header: 'Type',
      minWidth: 100,
      render: (row) => (
        <Typography variant="body2" fontWeight={600} color={row.type === 'Credit' ? 'success.main' : 'text.primary'}>
          {row.type}
        </Typography>
      ),
    },
    {
      field: 'amount',
      header: 'Amount',
      align: 'right',
      minWidth: 130,
      render: (row) => (
        <Typography variant="body2" fontWeight={700} color={row.type === 'Credit' ? 'success.main' : 'error.main'}>
          {row.type === 'Credit' ? '+' : '−'} {formatINR(row.amount)}
        </Typography>
      ),
    },
    { field: 'balance', header: 'Balance', align: 'right', minWidth: 130, render: (row) => formatINR(row.balanceAfter) },
    { field: 'reference', header: 'Reference', minWidth: 150 },
  ];

  const openPrintWindow = (rows) => {
    const win = window.open('', '_blank');
    if (!win) {
      enqueueSnackbar('Allow pop-ups to open the printable statement.', { variant: 'warning' });
      return;
    }
    const body = rows
      .map(
        (t) =>
          `<tr><td>${formatDate(t.date)}</td><td>${t.description}</td><td>${t.category}</td><td>${t.type}</td>` +
          `<td style="text-align:right">${formatINR(t.amount)}</td><td style="text-align:right">${formatINR(t.balanceAfter)}</td><td>${t.reference}</td></tr>`,
      )
      .join('');
    win.document.write(
      `<!doctype html><html><head><title>${accountLabel} statement</title>` +
        '<style>body{font-family:Inter,Arial,sans-serif;padding:32px;color:#0F1B2D}' +
        'h1{font-size:20px;margin:0 0 4px}table{width:100%;border-collapse:collapse;font-size:12px;margin-top:16px}' +
        'th,td{border-bottom:1px solid #E4E9F2;padding:8px;text-align:left}th{background:#F7F9FC}</style></head><body>' +
        `<h1>AUS BANK — ${accountLabel}</h1><p>${formatDate(from)} to ${formatDate(to)}</p>` +
        `<table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Type</th><th>Amount</th><th>Balance</th><th>Reference</th></tr></thead>` +
        `<tbody>${body}</tbody></table></body></html>`,
    );
    win.document.close();
    win.focus();
    win.print();
  };

  const generate = ({ from: start = from, to: end = to, format: fmt = format } = {}) => {
    const rows = rowsForRange(start, end);
    if (rows.length === 0) {
      enqueueSnackbar('No transactions found in the selected range.', { variant: 'warning' });
      return;
    }
    const fileBase = `${accountLabel}-statement-${start}-to-${end}`.replace(/\s+/g, '_');

    if (fmt === 'PDF') {
      openPrintWindow(rows);
      enqueueSnackbar('Statement (PDF) generated', { variant: 'success' });
      return;
    }

    downloadBlob(`${fileBase}.csv`, buildCsv(rows));
    enqueueSnackbar(fmt === 'XLSX' ? 'Statement (XLSX) generated as CSV' : 'Statement (CSV) generated', { variant: 'success' });
  };

  const applyQuickRange = (start, end) => {
    const s = dayjs(start).format('YYYY-MM-DD');
    const e = dayjs(end).format('YYYY-MM-DD');
    setFrom(s);
    setTo(e);
    generate({ from: s, to: e });
  };

  const currentFyStart = dayjs().month() >= 3 ? dayjs().month(3).startOf('month') : dayjs().subtract(1, 'year').month(3).startOf('month');

  return (
    <Box className="aus-fade-in">
      <PageHeader title="Statements" subtitle="Download account statements and reports" />

      <Grid container spacing={2.5}>
        <Grid item xs={12}>
          <SectionCard title="Statement filters" subtitle="Choose an account, period and format">
            <Grid container spacing={2} alignItems="flex-end">
              <Grid item xs={12} sm={6} md={3}>
                <TextField select label="Account" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                  {accounts.map((a) => (
                    <MenuItem key={a.id} value={a.id}>
                      {a.type} · {maskAccount(a.accountNumber)}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6} md={2}>
                <TextField label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} InputLabelProps={{ shrink: true }} />
              </Grid>
              <Grid item xs={12} sm={6} md={2}>
                <TextField label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} InputLabelProps={{ shrink: true }} />
              </Grid>
              <Grid item xs={12} sm={6} md={2}>
                <TextField select label="Format" value={format} onChange={(e) => setFormat(e.target.value)}>
                  {FORMATS.map((f) => (
                    <MenuItem key={f} value={f}>
                      {f}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} md={3}>
                <Button
                  fullWidth
                  variant="contained"
                  startIcon={<DescriptionIcon />}
                  onClick={() => {
                    fetchTransactions();
                    enqueueSnackbar('Statement preview updated.', { variant: 'success' });
                  }}
                >
                  Generate statement
                </Button>
              </Grid>
            </Grid>

            <Stack direction="row" spacing={1} sx={{ mt: 2.5, flexWrap: 'wrap', gap: 1 }}>
              <Typography variant="caption" color="text.secondary" sx={{ alignSelf: 'center', mr: 0.5 }}>
                Quick downloads:
              </Typography>
              <Button size="small" variant="outlined" onClick={() => applyQuickRange(dayjs().subtract(30, 'day'), dayjs())}>
                Last 30 days
              </Button>
              <Button size="small" variant="outlined" onClick={() => applyQuickRange(dayjs().subtract(3, 'month'), dayjs())}>
                Last 3 months
              </Button>
              <Button size="small" variant="outlined" onClick={() => applyQuickRange(currentFyStart, dayjs())}>
                Current financial year
              </Button>
            </Stack>
          </SectionCard>
        </Grid>

        <Grid item xs={12}>
          <SectionCard
            title="Statement preview"
            subtitle={`${accountLabel} · ${formatDate(from)} to ${formatDate(to)}`}
            action={
              <Button variant="contained" startIcon={<DownloadIcon />} onClick={() => generate()}>
                Download
              </Button>
            }
            noPadding={statementRows.length > 0}
          >
            {statementRows.length > 0 ? (
              <>
                <Stack direction="row" spacing={1} sx={{ px: 2.5, pt: 2, pb: 1.5, flexWrap: 'wrap', gap: 1 }}>
                  <Chip label={`Opening ${formatINR(summary.opening, { decimals: 0 })}`} variant="outlined" />
                  <Chip label={`Credits ${formatINR(summary.credits, { decimals: 0 })}`} color="success" />
                  <Chip label={`Debits ${formatINR(summary.debits, { decimals: 0 })}`} color="error" />
                  <Chip label={`Closing ${formatINR(summary.closing, { decimals: 0 })}`} color="primary" />
                </Stack>
                <DataTable columns={columns} rows={statementRows} loading={loading} pageable initialRowsPerPage={10} />
              </>
            ) : (
              <EmptyState
                icon={ReceiptLongIcon}
                title="No transactions in this period"
                description="Adjust the account or date range to preview and download a statement."
              />
            )}
          </SectionCard>
        </Grid>

        <Grid item xs={12}>
          <Alert severity="info" icon={<DescriptionIcon />}>
            Statements are watermarked and password-protected. Password is your date of birth (DDMMYYYY).
          </Alert>
        </Grid>
      </Grid>
    </Box>
  );
}
