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
  Divider,
  Drawer,
  Grid,
  IconButton,
  LinearProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import DescriptionIcon from '@mui/icons-material/Description';
import HourglassBottomIcon from '@mui/icons-material/HourglassBottom';
import ThumbUpIcon from '@mui/icons-material/ThumbUp';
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

const TYPE_COLOR = {
  HOME: 'primary',
  PERSONAL: 'secondary',
  VEHICLE: 'success',
  BUSINESS: 'warning',
};

const REVIEWABLE = ['APPLIED', 'UNDER_REVIEW'];

export default function LoanApplications() {
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(true);
  const [loans, setLoans] = useState([]);
  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getAdminLoans()
      .then((res) => {
        if (active) setLoans(res);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return loans.filter((l) => {
      const matchesStatus = status === 'ALL' || l.status === status;
      const matchesSearch = !q || l.customerName.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [loans, status, search]);

  const totals = useMemo(() => {
    const applications = loans.filter((l) => REVIEWABLE.includes(l.status)).length;
    const approved = loans.filter((l) => l.status === 'APPROVED').length;
    const disbursed = loans.filter((l) => l.status === 'DISBURSED').length;
    const book = loans.reduce((s, l) => s + (l.principal || 0), 0);
    return { applications, approved, disbursed, book };
  }, [loans]);

  const decide = async (decision) => {
    if (!selected) return;
    setSubmitting(true);
    try {
      const updated = await api.decideLoan(selected.id, decision, remarks);
      setLoans((prev) => prev.map((l) => (l.id === selected.id ? { ...l, ...updated } : l)));
      enqueueSnackbar(`Loan ${decision === 'APPROVED' ? 'approved' : 'rejected'}`, {
        variant: decision === 'APPROVED' ? 'success' : 'warning',
      });
      setSelected(null);
      setRejectOpen(false);
      setRemarks('');
    } catch (err) {
      enqueueSnackbar(err.message || 'Action failed. Please try again.', { variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    { field: 'id', header: 'Application ID', minWidth: 130 },
    { field: 'customerName', header: 'Customer', minWidth: 180 },
    {
      field: 'type',
      header: 'Type',
      minWidth: 110,
      render: (row) => <Chip size="small" label={row.type} color={TYPE_COLOR[row.type] || 'default'} />,
    },
    {
      field: 'principal',
      header: 'Principal',
      align: 'right',
      minWidth: 140,
      render: (row) => (
        <Typography variant="body2" fontWeight={700}>
          {formatINR(row.principal)}
        </Typography>
      ),
    },
    { field: 'interestRate', header: 'Rate', align: 'right', minWidth: 90, render: (row) => `${row.interestRate}%` },
    { field: 'tenureMonths', header: 'Tenure', align: 'right', minWidth: 110, render: (row) => `${row.tenureMonths} mo` },
    {
      field: 'emi',
      header: 'EMI',
      align: 'right',
      minWidth: 130,
      render: (row) => formatINR(row.emi),
    },
    {
      field: 'status',
      header: 'Status',
      align: 'center',
      render: (row) => <StatusChip status={row.status} />,
    },
    { field: 'appliedAt', header: 'Applied', minWidth: 130, render: (row) => formatDate(row.appliedAt) },
    {
      field: 'actions',
      header: 'Actions',
      align: 'right',
      minWidth: 110,
      render: (row) => (
        <Button
          size="small"
          variant="outlined"
          onClick={() => {
            setRemarks('');
            setSelected(row);
          }}
        >
          Review
        </Button>
      ),
    },
  ];

  const reviewable = selected && REVIEWABLE.includes(selected.status);
  const paidProgress = selected?.tenureMonths
    ? Math.min(100, Math.round((selected.paidInstallments / selected.tenureMonths) * 100))
    : 0;

  return (
    <Box className="aus-fade-in">
      <PageHeader title="Loan Applications" subtitle="Review, approve and disburse loan requests" />

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Applications" value={totals.applications} icon={DescriptionIcon} accent={brand.gold} footer="awaiting review" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Approved" value={totals.approved} icon={ThumbUpIcon} accent={brand.blue} footer="sanctioned" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Disbursed" value={totals.disbursed} icon={CheckCircleIcon} accent={brand.green} footer="funded" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Total loan book"
            value={formatINR(totals.book, { decimals: 0 })}
            icon={AccountBalanceIcon}
            accent={brand.navy}
            footer="aggregate principal"
            loading={loading}
          />
        </Grid>

        <Grid item xs={12}>
          <Alert severity="info" sx={{ borderRadius: 3 }}>
            Approvals above ₹25,00,000 require credit committee sign-off.
          </Alert>
        </Grid>

        <Grid item xs={12}>
          <SectionCard title="Filters" subtitle="Refine applications by status or customer" sx={{ height: 'auto' }}>
            <Grid container spacing={2}>
              <Grid item xs={12} md={6}>
                <TextField
                  label="Search"
                  placeholder="Search by customer name"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField select label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
                  <MenuItem value="ALL">All</MenuItem>
                  <MenuItem value="APPLIED">Applied</MenuItem>
                  <MenuItem value="UNDER_REVIEW">Under review</MenuItem>
                  <MenuItem value="APPROVED">Approved</MenuItem>
                  <MenuItem value="DISBURSED">Disbursed</MenuItem>
                  <MenuItem value="REJECTED">Rejected</MenuItem>
                  <MenuItem value="CLOSED">Closed</MenuItem>
                </TextField>
              </Grid>
            </Grid>
          </SectionCard>
        </Grid>

        <Grid item xs={12}>
          <SectionCard title="Loan applications" subtitle={`${filtered.length} record${filtered.length === 1 ? '' : 's'}`} noPadding>
            <DataTable
              columns={columns}
              rows={filtered}
              loading={loading}
              emptyMessage="No loan applications match your filters."
              maxHeight={560}
            />
          </SectionCard>
        </Grid>
      </Grid>

      <Drawer anchor="right" open={Boolean(selected)} onClose={() => setSelected(null)}>
        {selected && (
          <Box sx={{ width: { xs: '100vw', sm: 440 }, p: 3 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Box>
                <Typography variant="subtitle1" fontWeight={700}>
                  Loan details
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {selected.id}
                </Typography>
              </Box>
              <IconButton size="small" onClick={() => setSelected(null)}>
                <CloseIcon fontSize="small" />
              </IconButton>
            </Stack>
            <Divider sx={{ my: 2 }} />

            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 2 }}>
              <Chip size="small" label={selected.type} color={TYPE_COLOR[selected.type] || 'default'} />
              <StatusChip status={selected.status} />
            </Stack>

            <Stack spacing={1.5}>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2" color="text.secondary">Customer</Typography>
                <Typography variant="body2" fontWeight={600}>{selected.customerName}</Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2" color="text.secondary">Principal</Typography>
                <Typography variant="body2" fontWeight={700}>{formatINR(selected.principal)}</Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2" color="text.secondary">Interest rate</Typography>
                <Typography variant="body2" fontWeight={600}>{selected.interestRate}%</Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2" color="text.secondary">Tenure</Typography>
                <Typography variant="body2" fontWeight={600}>{selected.tenureMonths} months</Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2" color="text.secondary">EMI</Typography>
                <Typography variant="body2" fontWeight={700}>{formatINR(selected.emi)}</Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2" color="text.secondary">Outstanding</Typography>
                <Typography variant="body2" fontWeight={600}>{formatINR(selected.outstanding)}</Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2" color="text.secondary">Applied on</Typography>
                <Typography variant="body2" fontWeight={600}>{formatDate(selected.appliedAt)}</Typography>
              </Stack>
            </Stack>

            <Box sx={{ mt: 2.5 }}>
              <Typography variant="caption" color="text.secondary">
                Repayment progress — {selected.paidInstallments} of {selected.tenureMonths} installments
              </Typography>
              <LinearProgress variant="determinate" value={paidProgress} sx={{ mt: 1, height: 8, borderRadius: 4 }} />
            </Box>

            <Box sx={{ mt: 2.5, p: 2, borderRadius: 2, bgcolor: brand.canvas, border: `1px solid ${brand.border}` }}>
              <Typography variant="caption" color="text.secondary">Purpose</Typography>
              <Typography variant="body2" sx={{ mt: 0.5 }}>
                {selected.purpose || '—'}
              </Typography>
            </Box>

            {reviewable ? (
              <>
                <TextField
                  label="Remarks"
                  placeholder="Add a decision note (optional)"
                  multiline
                  minRows={2}
                  sx={{ mt: 2.5 }}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                />
                <Stack direction="row" spacing={1.5} sx={{ mt: 2.5 }}>
                  <Button
                    fullWidth
                    variant="contained"
                    color="success"
                    startIcon={<CheckCircleIcon />}
                    disabled={submitting}
                    onClick={() => decide('APPROVED')}
                  >
                    Approve
                  </Button>
                  <Button
                    fullWidth
                    variant="outlined"
                    color="error"
                    startIcon={<CancelIcon />}
                    disabled={submitting}
                    onClick={() => setRejectOpen(true)}
                  >
                    Reject
                  </Button>
                </Stack>
              </>
            ) : (
              <Alert severity="info" icon={false} sx={{ mt: 2.5, borderRadius: 2, bgcolor: brand.canvas }}>
                This application has already been {selected.status.toLowerCase().replace('_', ' ')} and cannot be modified.
              </Alert>
            )}
          </Box>
        )}
      </Drawer>

      <Dialog open={rejectOpen} onClose={() => !submitting && setRejectOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 700 }}>Reject loan application</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {selected?.customerName} · {formatINR(selected?.principal || 0)}
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setRejectOpen(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="contained" color="error" onClick={() => decide('REJECTED')} disabled={submitting}>
            Confirm rejection
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
