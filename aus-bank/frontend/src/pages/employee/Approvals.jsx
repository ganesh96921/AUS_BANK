import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import RequestQuoteIcon from '@mui/icons-material/RequestQuote';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import { useSnackbar } from 'notistack';

import PageHeader from '../../components/PageHeader';
import SectionCard from '../../components/SectionCard';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import EmptyState from '../../components/EmptyState';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatINR, timeAgo } from '../../utils/format';

export default function Approvals() {
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState([]);
  const [tab, setTab] = useState('ALL');
  const [dialog, setDialog] = useState({ open: false, row: null, decision: 'APPROVED' });
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getApprovals()
      .then((res) => {
        if (active) setRows(res);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(
    () => (tab === 'ALL' ? rows : rows.filter((r) => r.kind === tab)),
    [rows, tab],
  );

  const totals = useMemo(() => {
    const value = rows.reduce((s, r) => s + (r.amount || 0), 0);
    const txns = rows.filter((r) => r.kind === 'TRANSACTION').length;
    const loans = rows.filter((r) => r.kind === 'LOAN').length;
    return { value, txns, loans };
  }, [rows]);

  const openDecision = (row, decision) => {
    setRemarks('');
    setDialog({ open: true, row, decision });
  };

  const confirmDecision = async () => {
    const { row, decision } = dialog;
    if (!row) return;
    setSubmitting(true);
    try {
      if (row.kind === 'LOAN') {
        await api.decideLoan(row.id, decision, remarks);
      }
      enqueueSnackbar(
        `${row.kind === 'LOAN' ? 'Loan' : 'Transaction'} ${decision === 'APPROVED' ? 'approved' : 'rejected'}`,
        { variant: decision === 'APPROVED' ? 'success' : 'warning' },
      );
      setRows((prev) => prev.filter((r) => r.id !== row.id));
      setDialog({ open: false, row: null, decision: 'APPROVED' });
    } catch (err) {
      enqueueSnackbar(err.message || 'Action failed. Please try again.', { variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      field: 'kind',
      header: 'Type',
      minWidth: 130,
      render: (row) => (
        <Chip
          size="small"
          label={row.kind === 'LOAN' ? 'Loan' : 'Transaction'}
          color={row.kind === 'LOAN' ? 'primary' : 'secondary'}
        />
      ),
    },
    {
      field: 'title',
      header: 'Request',
      minWidth: 240,
      render: (row) => (
        <Typography variant="body2" fontWeight={600}>
          {row.title}
        </Typography>
      ),
    },
    { field: 'party', header: 'Party', minWidth: 180 },
    {
      field: 'amount',
      header: 'Amount',
      align: 'right',
      minWidth: 150,
      render: (row) => (
        <Typography variant="body2" fontWeight={700}>
          {formatINR(row.amount)}
        </Typography>
      ),
    },
    {
      field: 'channel',
      header: 'Channel',
      minWidth: 120,
      render: (row) => <Chip size="small" label={row.channel} variant="outlined" />,
    },
    {
      field: 'createdAt',
      header: 'Requested',
      minWidth: 130,
      render: (row) => timeAgo(row.createdAt),
    },
    {
      field: 'status',
      header: 'Status',
      align: 'center',
      render: (row) => <StatusChip status={row.status} />,
    },
    {
      field: 'actions',
      header: 'Actions',
      align: 'right',
      minWidth: 200,
      render: (row) => (
        <Stack direction="row" spacing={1} justifyContent="flex-end">
          <Button
            size="small"
            variant="contained"
            color="success"
            startIcon={<CheckCircleIcon />}
            onClick={() => openDecision(row, 'APPROVED')}
          >
            Approve
          </Button>
          <Button
            size="small"
            variant="outlined"
            color="error"
            startIcon={<CancelIcon />}
            onClick={() => openDecision(row, 'REJECTED')}
          >
            Reject
          </Button>
        </Stack>
      ),
    },
  ];

  return (
    <Box className="aus-fade-in">
      <PageHeader title="Transaction Approval" subtitle="Authorise high-value transfers and loan requests" />

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Pending items" value={rows.length} icon={RequestQuoteIcon} accent={brand.gold} footer="awaiting action" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Total value pending"
            value={formatINR(totals.value, { decimals: 0 })}
            icon={AccountBalanceWalletIcon}
            accent={brand.navy}
            footer="across approvals"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Transactions count" value={totals.txns} icon={SwapHorizIcon} accent={brand.blue} footer="high-value transfers" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Loans count" value={totals.loans} icon={RequestQuoteIcon} accent={brand.green} footer="loan requests" loading={loading} />
        </Grid>

        <Grid item xs={12}>
          <SectionCard
            title="Approval queue"
            subtitle="Review and authorise pending items"
            action={
              <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" allowScrollButtonsMobile>
                <Tab value="ALL" label="All" />
                <Tab value="TRANSACTION" label="Transactions" />
                <Tab value="LOAN" label="Loans" />
              </Tabs>
            }
            noPadding
          >
            {!loading && filtered.length === 0 ? (
              <EmptyState title="Nothing pending" description="There are no approvals awaiting your decision." />
            ) : (
              <DataTable
                columns={columns}
                rows={filtered}
                loading={loading}
                emptyMessage="No approvals match this filter."
                maxHeight={560}
              />
            )}
          </SectionCard>
        </Grid>
      </Grid>

      <Dialog open={dialog.open} onClose={() => !submitting && setDialog({ open: false, row: null, decision: 'APPROVED' })} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 700 }}>
          {dialog.decision === 'APPROVED' ? 'Approve' : 'Reject'}{' '}
          {dialog.row?.kind === 'LOAN' ? 'loan request' : 'transaction'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              {dialog.row?.party} · {formatINR(dialog.row?.amount || 0)}
            </Typography>
            <TextField
              label="Remarks"
              placeholder="Add a note for the audit trail (optional)"
              multiline
              minRows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setDialog({ open: false, row: null, decision: 'APPROVED' })} disabled={submitting}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color={dialog.decision === 'APPROVED' ? 'success' : 'error'}
            onClick={confirmDecision}
            disabled={submitting}
          >
            Confirm {dialog.decision === 'APPROVED' ? 'approval' : 'rejection'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
