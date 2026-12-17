import { useCallback, useEffect, useState } from 'react';
import { Box, Button, Chip, Grid, MenuItem, Stack, TextField, Typography } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import NorthEastIcon from '@mui/icons-material/NorthEast';
import SouthWestIcon from '@mui/icons-material/SouthWest';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLongOutlined';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import UndoIcon from '@mui/icons-material/Undo';
import { useSnackbar } from 'notistack';

import PageHeader from './PageHeader';
import SectionCard from './SectionCard';
import StatCard from './StatCard';
import DataTable from './DataTable';
import StatusChip from './StatusChip';
import { api } from '../services/api';
import { brand } from '../theme';
import { formatINR, formatDateTime, maskAccount } from '../utils/format';

const TRANSFER_TYPE_LABEL = {
  OWN_ACCOUNT: 'Own account → own account',
  CUSTOMER_TO_CUSTOMER: 'Customer → Customer',
  CUSTOMER_TO_EMPLOYEE: 'Customer → Employee',
  EMPLOYEE_TO_CUSTOMER: 'Employee → Customer',
};

const STATUS_OPTIONS = ['ALL', 'SUCCESS', 'PENDING', 'FAILED', 'REVERSED'];

/** Builds a plain-text receipt from a transfer + its General Ledger journals. */
export function buildReceiptText(transfer, ledger = []) {
  const lines = [
    'AUS BANK — Transfer Receipt',
    '----------------------------------------',
    `Reference        : ${transfer.reference}`,
    `Status           : ${transfer.status}`,
    `Date & time      : ${formatDateTime(transfer.completedAt || transfer.createdAt)}`,
    `Transfer type    : ${TRANSFER_TYPE_LABEL[transfer.transferType] || transfer.transferType}`,
    `Channel          : ${transfer.channel}`,
    '',
    `From holder      : ${transfer.sourceHolderName}`,
    `From account     : ${maskAccount(transfer.sourceAccountNumber)}`,
    `Beneficiary      : ${transfer.beneficiaryName}`,
    `Beneficiary A/C  : ${maskAccount(transfer.beneficiaryAccountNumber)}`,
    '',
    `Amount           : ${formatINR(transfer.amount)}`,
    `Transaction fee  : ${formatINR(transfer.fee)}`,
    `Total debit      : ${formatINR(transfer.totalDebit)}`,
    `Remark           : ${transfer.remark || '—'}`,
  ];
  if (transfer.demo) {
    lines.push('', 'Simulated confirmation only. No account was debited or credited.');
  }
  if (ledger.length) {
    lines.push('', 'General Ledger journals:');
    ledger.forEach((l) => lines.push(`  ${String(l.entryType).padEnd(6)} ${maskAccount(l.accountNumber)}  ${formatINR(l.amount)}`));
  }
  return lines.join('\n');
}

/**
 * Account-to-account transfer history, shared by the Customer and Employee
 * portals. Shows reference, sender, receiver, amount, type, date/time and
 * status with search, filtering and per-row receipt download.
 */
export default function TransferHistory({ role = 'CUSTOMER' }) {
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [downloadingId, setDownloadingId] = useState(null);

  const load = useCallback(() => {
    let active = true;
    setLoading(true);
    api
      .getTransferHistory({ search, status })
      .then((res) => {
        if (!active) return;
        setItems(res.items || []);
        setSummary(res.summary || null);
      })
      .catch((e) => active && enqueueSnackbar(e.message, { variant: 'error' }))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [search, status, enqueueSnackbar]);

  useEffect(() => load(), [load]);

  const downloadReceipt = async (row) => {
    try {
      setDownloadingId(row.id);
      const data = await api.getTransferReceipt(row.id);
      const transfer = data.transfer || row;
      const text = buildReceiptText(transfer, data.ledger || []);
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `AUS-receipt-${transfer.reference}.txt`;
      link.click();
      URL.revokeObjectURL(url);
      enqueueSnackbar('Receipt downloaded', { variant: 'success' });
    } catch (e) {
      enqueueSnackbar(e.message, { variant: 'error' });
    } finally {
      setDownloadingId(null);
    }
  };

  const showDirection = role !== 'ADMIN';

  const columns = [
    {
      field: 'reference',
      header: 'Reference',
      minWidth: 170,
      render: (row) => (
        <Stack direction="row" spacing={1.25} alignItems="center">
          <Box
            sx={{
              width: 34,
              height: 34,
              borderRadius: 2,
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
              bgcolor: row.direction === 'IN' ? `${brand.green}14` : `${brand.blue}14`,
              color: row.direction === 'IN' ? brand.green : brand.blue,
            }}
          >
            {row.direction === 'IN' ? <SouthWestIcon fontSize="small" /> : <NorthEastIcon fontSize="small" />}
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" fontWeight={700}>
              {row.reference}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {formatDateTime(row.completedAt || row.createdAt)}
            </Typography>
          </Box>
        </Stack>
      ),
    },
    {
      field: 'source',
      header: 'Sender',
      minWidth: 210,
      render: (row) => (
        <Box>
          <Typography variant="body2" fontWeight={600}>
            {row.sourceHolderName}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {maskAccount(row.sourceAccountNumber)}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'beneficiary',
      header: 'Receiver',
      minWidth: 210,
      render: (row) => (
        <Box>
          <Typography variant="body2" fontWeight={600}>
            {row.beneficiaryName}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {maskAccount(row.beneficiaryAccountNumber)}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'transferType',
      header: 'Transfer type',
      minWidth: 180,
      render: (row) => (
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <Chip size="small" variant="outlined" label={row.channel} />
          <Typography variant="caption" color="text.secondary">
            {TRANSFER_TYPE_LABEL[row.transferType] || row.transferType}
          </Typography>
        </Stack>
      ),
    },
    {
      field: 'amount',
      header: 'Amount',
      align: 'right',
      minWidth: 140,
      render: (row) => (
        <Typography variant="body2" fontWeight={700} color={row.direction === 'IN' ? 'success.main' : 'text.primary'}>
          {row.direction === 'IN' ? '+' : '−'} {formatINR(row.amount)}
        </Typography>
      ),
    },
    {
      field: 'status',
      header: 'Status',
      align: 'center',
      render: (row) => <StatusChip status={row.status} />,
    },
    {
      field: 'actions',
      header: 'Receipt',
      align: 'right',
      minWidth: 130,
      render: (row) => (
        <Button
          size="small"
          variant="outlined"
          startIcon={<DownloadIcon />}
          disabled={downloadingId === row.id}
          onClick={() => downloadReceipt(row)}
        >
          Receipt
        </Button>
      ),
    },
  ];

  const description =
    role === 'EMPLOYEE'
      ? 'Transfers you sent from your account and received from customers'
      : 'Your account-to-account transfers';

  return (
    <Box className="aus-fade-in">
      <PageHeader title="Transaction History" subtitle={description} />

      <Grid container spacing={2.5}>
        <Grid item xs={6} md={3}>
          <StatCard label="Total" value={summary?.total ?? 0} icon={ReceiptLongIcon} accent={brand.blue} footer="all transfers" loading={loading} />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard label="Successful" value={summary?.success ?? 0} icon={CheckCircleIcon} accent={brand.green} footer="settled" loading={loading} />
        </Grid>
        <Grid item xs={6} md={2}>
          <StatCard label="Pending" value={summary?.pending ?? 0} icon={HourglassEmptyIcon} accent={brand.gold} footer="in flight" loading={loading} />
        </Grid>
        <Grid item xs={6} md={2}>
          <StatCard label="Failed" value={summary?.failed ?? 0} icon={ErrorOutlineIcon} accent={brand.red} footer="declined" loading={loading} />
        </Grid>
        <Grid item xs={12} md={2}>
          <StatCard label="Reversed" value={summary?.reversed ?? 0} icon={UndoIcon} accent={brand.navy} footer="reversed" loading={loading} />
        </Grid>

        <Grid item xs={12}>
          <SectionCard title="Filters" subtitle="Search and refine your transfer history" sx={{ height: 'auto' }}>
            <Grid container spacing={2}>
              <Grid item xs={12} md={8}>
                <TextField
                  label="Search"
                  placeholder="Reference, beneficiary, holder or remark"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField select label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
                  {STATUS_OPTIONS.map((s) => (
                    <MenuItem key={s} value={s}>
                      {s === 'ALL' ? 'All statuses' : s}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>
          </SectionCard>
        </Grid>

        <Grid item xs={12}>
          <SectionCard
            title="Transfers"
            subtitle={`${items.length} record${items.length === 1 ? '' : 's'}`}
            noPadding
          >
            <DataTable
              columns={columns}
              rows={items}
              loading={loading}
              emptyMessage="No transfers match your filters yet."
              maxHeight={560}
            />
          </SectionCard>
        </Grid>
      </Grid>
    </Box>
  );
}
