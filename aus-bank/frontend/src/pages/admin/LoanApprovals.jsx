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
  LinearProgress,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import HourglassBottomIcon from '@mui/icons-material/HourglassBottom';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import { useSnackbar } from 'notistack';

import PageHeader from '../../components/PageHeader';
import SectionCard from '../../components/SectionCard';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatINR, formatDate } from '../../utils/format';

const STATUS_TABS = ['ALL', 'APPLIED', 'UNDER_REVIEW', 'APPROVED', 'DISBURSED', 'REJECTED', 'CLOSED'];
const DECIDABLE = ['APPLIED', 'UNDER_REVIEW'];
const TYPE_LABEL = {
  HOME: 'Home loan',
  PERSONAL: 'Personal loan',
  VEHICLE: 'Vehicle loan',
  BUSINESS: 'Business loan',
};

const typeLabel = (type) => TYPE_LABEL[type] || type;

function DetailRow({ label, value }) {
  return (
    <Stack direction="row" justifyContent="space-between" spacing={2}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={600} sx={{ textAlign: 'right' }}>
        {value}
      </Typography>
    </Stack>
  );
}

export default function LoanApprovals() {
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('ALL');
  const [type, setType] = useState('ALL');
  const [search, setSearch] = useState('');

  const [viewLoan, setViewLoan] = useState(null);
  const [decision, setDecision] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getAdminLoans()
      .then((res) => active && setRows(res))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const typeOptions = useMemo(() => Array.from(new Set(rows.map((r) => r.type))), [rows]);

  const stats = useMemo(
    () => ({
      total: rows.length,
      pending: rows.filter((r) => DECIDABLE.includes(r.status)).length,
      approved: rows.filter((r) => r.status === 'APPROVED' || r.status === 'DISBURSED').length,
      book: rows.reduce((s, r) => s + r.principal, 0),
    }),
    [rows],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (status === 'ALL' || r.status === status) &&
        (type === 'ALL' || r.type === type) &&
        (!q || r.customerName.toLowerCase().includes(q)),
    );
  }, [rows, status, type, search]);

  const openDecision = (loan, value) => {
    setRemarks('');
    setDecision({ loan, value });
  };

  const submitDecision = async () => {
    setSubmitting(true);
    try {
      const updated = await api.decideLoan(decision.loan.id, decision.value, remarks);
      setRows((prev) => prev.map((l) => (l.id === updated.id ? { ...l, ...updated } : l)));
      enqueueSnackbar(
        `Loan ${updated.id} ${decision.value === 'APPROVED' ? 'approved' : 'rejected'}`,
        { variant: decision.value === 'APPROVED' ? 'success' : 'info' },
      );
      setDecision(null);
    } catch (err) {
      enqueueSnackbar(err.message || 'Action failed. Please try again.', { variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const paidPct = viewLoan
    ? Math.min(100, Math.round((viewLoan.paidInstallments / viewLoan.tenureMonths) * 100))
    : 0;

  const columns = [
    {
      field: 'id',
      header: 'ID',
      minWidth: 90,
      render: (row) => (
        <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
          {row.id}
        </Typography>
      ),
    },
    {
      field: 'customerName',
      header: 'Customer',
      minWidth: 160,
      render: (row) => (
        <Typography variant="body2" fontWeight={600}>
          {row.customerName}
        </Typography>
      ),
    },
    {
      field: 'type',
      header: 'Type',
      minWidth: 130,
      render: (row) => <Chip size="small" label={typeLabel(row.type)} variant="outlined" />,
    },
    {
      field: 'principal',
      header: 'Principal',
      align: 'right',
      minWidth: 140,
      render: (row) => formatINR(row.principal, { decimals: 0 }),
    },
    {
      field: 'interestRate',
      header: 'Rate %',
      align: 'right',
      minWidth: 90,
      render: (row) => `${row.interestRate}%`,
    },
    {
      field: 'tenureMonths',
      header: 'Tenure',
      align: 'right',
      minWidth: 90,
      render: (row) => `${row.tenureMonths} mo`,
    },
    {
      field: 'emi',
      header: 'EMI',
      align: 'right',
      minWidth: 130,
      render: (row) => formatINR(row.emi, { decimals: 0 }),
    },
    {
      field: 'status',
      header: 'Status',
      align: 'center',
      render: (row) => <StatusChip status={row.status} />,
    },
    {
      field: 'appliedAt',
      header: 'Applied',
      minWidth: 120,
      render: (row) => formatDate(row.appliedAt),
    },
    {
      field: 'actions',
      header: 'Actions',
      align: 'right',
      minWidth: 180,
      render: (row) =>
        DECIDABLE.includes(row.status) ? (
          <Stack direction="row" spacing={1} justifyContent="flex-end">
            <Button size="small" color="success" onClick={() => openDecision(row, 'APPROVED')}>
              Approve
            </Button>
            <Button size="small" color="error" onClick={() => openDecision(row, 'REJECTED')}>
              Reject
            </Button>
          </Stack>
        ) : (
          <Button size="small" onClick={() => setViewLoan(row)}>
            View
          </Button>
        ),
    },
  ];

  return (
    <Box className="aus-fade-in">
      <PageHeader title="Loan Approvals" subtitle="Central approval desk for retail and business lending" />

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Total applications"
            value={stats.total}
            icon={AccountBalanceIcon}
            accent={brand.blue}
            footer="across all products"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Pending decision"
            value={stats.pending}
            icon={HourglassBottomIcon}
            accent={brand.gold}
            footer="awaiting an officer"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Approved"
            value={stats.approved}
            icon={CheckCircleIcon}
            accent={brand.green}
            footer="including disbursed"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Loan book"
            value={formatINR(stats.book, { decimals: 0 })}
            icon={AccountBalanceIcon}
            accent={brand.navy}
            footer="total principal"
            loading={loading}
          />
        </Grid>

        <Grid item xs={12}>
          <Alert severity="info" sx={{ borderRadius: 3 }}>
            Approvals above ₹25,00,000 require two-person authorisation.
          </Alert>
        </Grid>

        <Grid item xs={12}>
          <SectionCard
            title="Application queue"
            subtitle={`${filtered.length} application${filtered.length === 1 ? '' : 's'}`}
            noPadding
            contentSx={{ pt: 0 }}
            action={
              <Tabs
                value={status}
                onChange={(_, v) => setStatus(v)}
                variant="scrollable"
                scrollButtons="auto"
                sx={{ minHeight: 40 }}
              >
                {STATUS_TABS.map((s) => (
                  <Tab
                    key={s}
                    label={s === 'ALL' ? 'All' : s.replace('_', ' ')}
                    value={s}
                    sx={{ minHeight: 40, minWidth: 'auto', px: 1.5 }}
                  />
                ))}
              </Tabs>
            }
          >
            <Grid container spacing={2} sx={{ px: 2.5, py: 2 }}>
              <Grid item xs={12} md={8}>
                <TextField
                  label="Search"
                  placeholder="Search by customer name"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField select label="Loan type" value={type} onChange={(e) => setType(e.target.value)}>
                  <MenuItem value="ALL">All types</MenuItem>
                  {typeOptions.map((t) => (
                    <MenuItem key={t} value={t}>
                      {typeLabel(t)}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>
            <DataTable
              columns={columns}
              rows={filtered}
              loading={loading}
              emptyMessage="No loan applications match the selected filters."
            />
          </SectionCard>
        </Grid>
      </Grid>

      {/* Decision dialog */}
      <Dialog
        open={Boolean(decision)}
        onClose={() => !submitting && setDecision(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle sx={{ fontWeight: 700 }}>
          {decision?.value === 'APPROVED' ? 'Approve loan' : 'Reject loan'}
        </DialogTitle>
        <DialogContent>
          {decision && (
            <Stack spacing={2.5} sx={{ mt: 1 }}>
              <Stack spacing={1.5}>
                <DetailRow label="Application" value={decision.loan.id} />
                <DetailRow label="Customer" value={decision.loan.customerName} />
                <DetailRow label="Product" value={typeLabel(decision.loan.type)} />
                <DetailRow label="Principal" value={formatINR(decision.loan.principal, { decimals: 0 })} />
                <DetailRow label="Interest rate" value={`${decision.loan.interestRate}%`} />
                <DetailRow label="Tenure" value={`${decision.loan.tenureMonths} months`} />
                <DetailRow label="Estimated EMI" value={formatINR(decision.loan.emi, { decimals: 0 })} />
              </Stack>
              <TextField
                label="Remarks"
                placeholder="Add a note for the customer record"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                multiline
                minRows={2}
              />
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setDecision(null)} disabled={submitting}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color={decision?.value === 'APPROVED' ? 'success' : 'error'}
            onClick={submitDecision}
            disabled={submitting}
          >
            {decision?.value === 'APPROVED' ? 'Confirm approval' : 'Confirm rejection'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Read-only detail dialog */}
      <Dialog open={Boolean(viewLoan)} onClose={() => setViewLoan(null)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 700 }}>Loan details</DialogTitle>
        <DialogContent>
          {viewLoan && (
            <Stack spacing={2.5} sx={{ mt: 1 }}>
              <Stack spacing={1.5}>
                <DetailRow label="Application" value={viewLoan.id} />
                <DetailRow label="Customer" value={viewLoan.customerName} />
                <DetailRow label="Product" value={typeLabel(viewLoan.type)} />
                <DetailRow label="Purpose" value={viewLoan.purpose || '—'} />
                <DetailRow label="Principal" value={formatINR(viewLoan.principal, { decimals: 0 })} />
                <DetailRow label="Interest rate" value={`${viewLoan.interestRate}%`} />
                <DetailRow label="Tenure" value={`${viewLoan.tenureMonths} months`} />
                <DetailRow label="EMI" value={formatINR(viewLoan.emi, { decimals: 0 })} />
                <DetailRow label="Outstanding" value={formatINR(viewLoan.outstanding, { decimals: 0 })} />
                <DetailRow label="Applied on" value={formatDate(viewLoan.appliedAt)} />
              </Stack>
              <Box>
                <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                  <Typography variant="caption" color="text.secondary">
                    Paid instalments
                  </Typography>
                  <Typography variant="caption" fontWeight={600}>
                    {viewLoan.paidInstallments} / {viewLoan.tenureMonths}
                  </Typography>
                </Stack>
                <LinearProgress variant="determinate" value={paidPct} sx={{ height: 8, borderRadius: 4 }} />
              </Box>
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setViewLoan(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
