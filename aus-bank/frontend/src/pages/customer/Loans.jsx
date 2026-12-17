import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  LinearProgress,
  MenuItem,
  Slider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import PaymentsIcon from '@mui/icons-material/Payments';
import SavingsIcon from '@mui/icons-material/Savings';
import HourglassTopIcon from '@mui/icons-material/HourglassTop';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import HomeWorkIcon from '@mui/icons-material/HomeWork';
import DirectionsCarIcon from '@mui/icons-material/DirectionsCar';
import StorefrontIcon from '@mui/icons-material/Storefront';
import HistoryIcon from '@mui/icons-material/History';
import CalculateIcon from '@mui/icons-material/Calculate';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts';
import { useSnackbar } from 'notistack';

import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import SectionCard from '../../components/SectionCard';
import StatusChip from '../../components/StatusChip';
import EmptyState from '../../components/EmptyState';
import DataTable from '../../components/DataTable';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatINR, formatDate } from '../../utils/format';

const LOAN_PRODUCTS = [
  { type: 'PERSONAL', rate: 11.5, icon: PersonOutlineIcon, color: brand.blue, description: 'Quick funds for any personal need.' },
  { type: 'HOME', rate: 8.6, icon: HomeWorkIcon, color: brand.green, description: 'Low-cost finance for your dream home.' },
  { type: 'VEHICLE', rate: 9.2, icon: DirectionsCarIcon, color: brand.gold, description: 'Drive home your new car or bike.' },
  { type: 'BUSINESS', rate: 12.4, icon: StorefrontIcon, color: '#8E63E8', description: 'Working capital to grow your business.' },
];

const TENURE_PRESETS = [12, 24, 36, 60, 120, 240];

function computeEmi(principal, rate, months) {
  const p = Number(principal) || 0;
  const r = (Number(rate) || 0) / 12 / 100;
  const n = Number(months) || 0;
  if (!p || !n) return 0;
  if (!r) return p / n;
  return (p * r * (1 + r) ** n) / ((1 + r) ** n - 1);
}

function buildSchedule(loan) {
  const months = Math.min(12, loan.tenureMonths);
  const r = loan.interestRate / 12 / 100;
  let outstanding = loan.principal;
  const rows = [];
  for (let m = 1; m <= months; m += 1) {
    const interest = outstanding * r;
    const principalPaid = Math.max(0, Math.min(loan.emi - interest, outstanding));
    outstanding = Math.max(0, outstanding - principalPaid);
    rows.push({ id: m, month: m, emi: loan.emi, principal: principalPaid, interest, outstanding });
  }
  return rows;
}

const EMPTY_APPLY = {
  type: 'PERSONAL',
  principal: '500000',
  interestRate: '11.5',
  tenureMonths: 36,
  purpose: '',
};

export default function Loans() {
  const { customerId } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const [loading, setLoading] = useState(true);
  const [loans, setLoans] = useState([]);
  const [summary, setSummary] = useState(null);

  const [amount, setAmount] = useState(500000);
  const [rate, setRate] = useState(11.5);
  const [tenure, setTenure] = useState(36);

  const [applyOpen, setApplyOpen] = useState(false);
  const [applyForm, setApplyForm] = useState(EMPTY_APPLY);
  const [saving, setSaving] = useState(false);
  const [scheduleLoan, setScheduleLoan] = useState(null);

  const load = () => {
    setLoading(true);
    api
      .getLoans(customerId)
      .then((res) => {
        setLoans(res.items);
        setSummary(res.summary);
      })
      .catch((err) => enqueueSnackbar(err.message, { variant: 'error' }))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customerId]);

  const emi = useMemo(() => computeEmi(amount, rate, tenure), [amount, rate, tenure]);
  const totalPayable = emi * tenure;
  const totalInterest = Math.max(0, totalPayable - amount);

  const chartData = [
    { name: 'Principal', value: Math.round(amount) },
    { name: 'Interest', value: Math.round(totalInterest) },
  ];

  const scheduleRows = useMemo(() => (scheduleLoan ? buildSchedule(scheduleLoan) : []), [scheduleLoan]);

  const scheduleColumns = [
    { field: 'month', header: 'Month', align: 'center', minWidth: 70 },
    { field: 'emi', header: 'EMI', align: 'right', render: (row) => formatINR(row.emi, { decimals: 0 }) },
    { field: 'principal', header: 'Principal', align: 'right', render: (row) => formatINR(row.principal, { decimals: 0 }) },
    { field: 'interest', header: 'Interest', align: 'right', render: (row) => formatINR(row.interest, { decimals: 0 }) },
    { field: 'outstanding', header: 'Outstanding', align: 'right', render: (row) => formatINR(row.outstanding, { decimals: 0 }) },
  ];

  const openApply = (type) => {
    const product = LOAN_PRODUCTS.find((p) => p.type === type);
    setApplyForm({ ...EMPTY_APPLY, type: type || 'PERSONAL', interestRate: String(product?.rate ?? 11.5) });
    setApplyOpen(true);
  };

  const updateApply = (key) => (e) => {
    const value = e.target.value;
    setApplyForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'type') {
        const product = LOAN_PRODUCTS.find((p) => p.type === value);
        next.interestRate = String(product?.rate ?? prev.interestRate);
      }
      return next;
    });
  };

  const submitApplication = async () => {
    if (!applyForm.principal || Number(applyForm.principal) <= 0) {
      enqueueSnackbar('Enter a valid loan amount.', { variant: 'warning' });
      return;
    }
    setSaving(true);
    try {
      await api.applyLoan(customerId, {
        type: applyForm.type,
        principal: Number(applyForm.principal),
        interestRate: Number(applyForm.interestRate),
        tenureMonths: Number(applyForm.tenureMonths),
        purpose: applyForm.purpose,
      });
      enqueueSnackbar('Application submitted', { variant: 'success' });
      setApplyOpen(false);
      load();
    } catch (err) {
      enqueueSnackbar(err.message, { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box className="aus-fade-in">
      <PageHeader
        title="Loans"
        subtitle="Apply, track and repay your loans"
        action={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => openApply('PERSONAL')}>
            Apply for a loan
          </Button>
        }
      />

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Active loans" value={summary?.activeLoans ?? 0} icon={AccountBalanceIcon} accent={brand.blue} loading={loading} footer="disbursed & approved" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Total outstanding" value={formatINR(summary?.totalOutstanding || 0, { decimals: 0 })} icon={PaymentsIcon} accent={brand.red} loading={loading} footer="to be repaid" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Monthly EMI" value={formatINR(summary?.monthlyEmi || 0, { decimals: 0 })} icon={SavingsIcon} accent={brand.green} loading={loading} footer="every month" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Applications in progress" value={summary?.applications ?? 0} icon={HourglassTopIcon} accent={brand.gold} loading={loading} footer="under review" />
        </Grid>

        {/* Loan products */}
        <Grid item xs={12}>
          <SectionCard title="Loan products" subtitle="Choose a product to get started">
            <Grid container spacing={2}>
              {LOAN_PRODUCTS.map((product) => {
                const Icon = product.icon;
                return (
                  <Grid item xs={12} sm={6} md={3} key={product.type}>
                    <Box
                      sx={{
                        p: 2.5,
                        height: '100%',
                        borderRadius: 3,
                        border: `1px solid ${brand.border}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 1.5,
                      }}
                    >
                      <Box
                        sx={{
                          width: 46,
                          height: 46,
                          borderRadius: 2.5,
                          display: 'grid',
                          placeItems: 'center',
                          bgcolor: `${product.color}14`,
                          color: product.color,
                        }}
                      >
                        <Icon fontSize="small" />
                      </Box>
                      <Typography variant="subtitle1" fontWeight={700} textTransform="capitalize">
                        {product.type.toLowerCase()}
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
                        {product.description}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        starting from {product.rate}% p.a.
                      </Typography>
                      <Button size="small" variant="outlined" onClick={() => openApply(product.type)} sx={{ alignSelf: 'flex-start' }}>
                        Apply
                      </Button>
                    </Box>
                  </Grid>
                );
              })}
            </Grid>
          </SectionCard>
        </Grid>

        {/* EMI calculator */}
        <Grid item xs={12}>
          <SectionCard title="EMI calculator" subtitle="Estimate your monthly instalment" action={<CalculateIcon sx={{ color: brand.slate }} />}>
            <Grid container spacing={3}>
              <Grid item xs={12} md={7}>
                <Stack spacing={3}>
                  <Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, mb: 1 }}>
                      <Typography variant="body2" fontWeight={600}>
                        Loan amount
                      </Typography>
                      <TextField
                        type="number"
                        value={amount}
                        onChange={(e) => setAmount(Number(e.target.value))}
                        sx={{ maxWidth: 180 }}
                        InputProps={{ startAdornment: <Box component="span" sx={{ mr: 0.5, color: 'text.secondary' }}>₹</Box> }}
                      />
                    </Box>
                    <Slider value={amount} min={50000} max={10000000} step={50000} onChange={(_, v) => setAmount(v)} />
                  </Box>

                  <Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, mb: 1 }}>
                      <Typography variant="body2" fontWeight={600}>
                        Interest rate
                      </Typography>
                      <Typography variant="body2" fontWeight={700} color="text.secondary">
                        {rate.toFixed(1)}% p.a.
                      </Typography>
                    </Box>
                    <Slider value={rate} min={5} max={18} step={0.1} onChange={(_, v) => setRate(v)} />
                  </Box>

                  <Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, mb: 1 }}>
                      <Typography variant="body2" fontWeight={600}>
                        Tenure
                      </Typography>
                      <Typography variant="body2" fontWeight={700} color="text.secondary">
                        {tenure} months · {(tenure / 12).toFixed(1)} years
                      </Typography>
                    </Box>
                    <Slider value={tenure} min={6} max={240} step={6} onChange={(_, v) => setTenure(v)} />
                  </Box>
                </Stack>
              </Grid>

              <Grid item xs={12} md={5}>
                <Box sx={{ bgcolor: brand.canvas, borderRadius: 3, p: 2.5, height: '100%' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Estimated EMI
                  </Typography>
                  <Typography variant="h4" fontWeight={800} sx={{ color: brand.gold, mt: 0.5 }}>
                    {formatINR(emi, { decimals: 0 })}
                  </Typography>
                  <Stack spacing={1} sx={{ mt: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">Principal</Typography>
                      <Typography variant="body2" fontWeight={600}>{formatINR(amount, { decimals: 0 })}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">Total interest</Typography>
                      <Typography variant="body2" fontWeight={600}>{formatINR(totalInterest, { decimals: 0 })}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">Total payable</Typography>
                      <Typography variant="body2" fontWeight={700}>{formatINR(totalPayable, { decimals: 0 })}</Typography>
                    </Box>
                  </Stack>
                  <Box sx={{ height: 120, mt: 2 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                        <CartesianGrid vertical={false} stroke={brand.border} />
                        <XAxis dataKey="name" fontSize={12} stroke={brand.slate} />
                        <YAxis tickFormatter={(v) => `${Math.round(v / 1000)}k`} fontSize={12} stroke={brand.slate} />
                        <RTooltip formatter={(v) => formatINR(v, { decimals: 0 })} />
                        <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={44}>
                          <Cell fill={brand.blue} />
                          <Cell fill={brand.gold} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </Box>
                </Box>
              </Grid>
            </Grid>
          </SectionCard>
        </Grid>

        {/* My loans */}
        <Grid item xs={12}>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>
            My loans
          </Typography>
        </Grid>

        {!loading && loans.length === 0 && (
          <Grid item xs={12}>
            <SectionCard>
              <EmptyState
                icon={SavingsIcon}
                title="No loans yet"
                description="Apply for a loan and track its progress right here."
                action={
                  <Button variant="contained" startIcon={<AddIcon />} onClick={() => openApply('PERSONAL')}>
                    Apply for a loan
                  </Button>
                }
              />
            </SectionCard>
          </Grid>
        )}

        {loans.map((loan) => {
          const progress = loan.tenureMonths ? Math.min(100, (loan.paidInstallments / loan.tenureMonths) * 100) : 0;
          return (
            <Grid item xs={12} md={6} key={loan.id}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 2.5 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                    <Box>
                      <Typography variant="subtitle1" fontWeight={700} textTransform="capitalize">
                        {loan.type.toLowerCase()} loan
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {loan.id} · {loan.tenureMonths} months @ {loan.interestRate}% p.a.
                      </Typography>
                    </Box>
                    <StatusChip status={loan.status} />
                  </Stack>

                  <Grid container spacing={1.5}>
                    <Grid item xs={6} sm={3}>
                      <Typography variant="caption" color="text.secondary">Principal</Typography>
                      <Typography variant="body2" fontWeight={700}>{formatINR(loan.principal, { decimals: 0 })}</Typography>
                    </Grid>
                    <Grid item xs={6} sm={3}>
                      <Typography variant="caption" color="text.secondary">EMI</Typography>
                      <Typography variant="body2" fontWeight={700}>{formatINR(loan.emi, { decimals: 0 })}</Typography>
                    </Grid>
                    <Grid item xs={6} sm={3}>
                      <Typography variant="caption" color="text.secondary">Outstanding</Typography>
                      <Typography variant="body2" fontWeight={700}>{formatINR(loan.outstanding, { decimals: 0 })}</Typography>
                    </Grid>
                    <Grid item xs={6} sm={3}>
                      <Typography variant="caption" color="text.secondary">Paid</Typography>
                      <Typography variant="body2" fontWeight={700}>
                        {loan.paidInstallments}/{loan.tenureMonths}
                      </Typography>
                    </Grid>
                  </Grid>

                  <LinearProgress variant="determinate" value={progress} sx={{ mt: 2, height: 8, borderRadius: 4 }} />

                  <Stack direction="row" justifyContent="space-between" sx={{ mt: 1.5 }}>
                    <Typography variant="caption" color="text.secondary">
                      Applied {formatDate(loan.appliedAt)}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {loan.disbursedAt ? `Disbursed ${formatDate(loan.disbursedAt)}` : 'Not disbursed'}
                    </Typography>
                  </Stack>

                  <Divider sx={{ my: 2 }} />

                  <Button size="small" startIcon={<HistoryIcon />} onClick={() => setScheduleLoan(loan)}>
                    Repayment history
                  </Button>
                </CardContent>
              </Card>
            </Grid>
          );
        })}
      </Grid>

      {/* Apply dialog */}
      <Dialog open={applyOpen} onClose={() => setApplyOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Apply for a loan</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12} sm={6}>
              <TextField select label="Loan type" value={applyForm.type} onChange={updateApply('type')}>
                {LOAN_PRODUCTS.map((p) => (
                  <MenuItem key={p.type} value={p.type}>
                    {p.type.charAt(0) + p.type.slice(1).toLowerCase()} ({p.rate}%)
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Loan amount"
                type="number"
                value={applyForm.principal}
                onChange={updateApply('principal')}
                InputProps={{ startAdornment: <Box component="span" sx={{ mr: 0.5, color: 'text.secondary' }}>₹</Box> }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="Interest rate (% p.a.)" type="number" value={applyForm.interestRate} onChange={updateApply('interestRate')} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="Tenure (months)" type="number" value={applyForm.tenureMonths} onChange={updateApply('tenureMonths')} />
            </Grid>
            <Grid item xs={12}>
              <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
                {TENURE_PRESETS.map((m) => (
                  <Chip
                    key={m}
                    label={m >= 12 ? `${m / 12}y` : `${m}m`}
                    size="small"
                    color={Number(applyForm.tenureMonths) === m ? 'primary' : 'default'}
                    variant={Number(applyForm.tenureMonths) === m ? 'filled' : 'outlined'}
                    onClick={() => setApplyForm((prev) => ({ ...prev, tenureMonths: m }))}
                  />
                ))}
              </Stack>
            </Grid>
            <Grid item xs={12}>
              <TextField label="Purpose" value={applyForm.purpose} onChange={updateApply('purpose')} multiline minRows={3} placeholder="Tell us how you plan to use this loan" />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setApplyOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={submitApplication} disabled={saving}>
            {saving ? 'Submitting…' : 'Submit application'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Repayment schedule dialog */}
      <Dialog open={Boolean(scheduleLoan)} onClose={() => setScheduleLoan(null)} fullWidth maxWidth="md">
        <DialogTitle>Repayment history</DialogTitle>
        <DialogContent dividers sx={{ p: 0 }}>
          {scheduleLoan && (
            <Box sx={{ px: 3, py: 2 }}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {scheduleLoan.type.charAt(0) + scheduleLoan.type.slice(1).toLowerCase()} loan · EMI {formatINR(scheduleLoan.emi, { decimals: 0 })} · first
                12 instalments
              </Typography>
              <DataTable columns={scheduleColumns} rows={scheduleRows} pageable={false} emptyMessage="No schedule available." />
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setScheduleLoan(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
