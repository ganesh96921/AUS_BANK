import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Avatar,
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
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import GroupsIcon from '@mui/icons-material/Groups';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import PendingActionsIcon from '@mui/icons-material/PendingActions';
import SendIcon from '@mui/icons-material/Send';
import VerifiedIcon from '@mui/icons-material/Verified';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import PersonAddAlt1Icon from '@mui/icons-material/PersonAddAlt1';
import { useSnackbar } from 'notistack';

import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import SectionCard from '../../components/SectionCard';
import StatusChip from '../../components/StatusChip';
import EmptyState from '../../components/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatINR, maskAccount, initials } from '../../utils/format';

const BANKS = [
  'AUS BANK',
  'HDFC Bank',
  'ICICI Bank',
  'State Bank of India',
  'Axis Bank',
  'Kotak Mahindra Bank',
];

const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

const emptyForm = {
  name: '',
  accountNumber: '',
  confirmAccountNumber: '',
  ifsc: '',
  bankName: '',
  nickname: '',
  limit: '50000',
};

function InfoRow({ label, value }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={600} sx={{ textAlign: 'right' }}>
        {value}
      </Typography>
    </Box>
  );
}

export default function Beneficiaries() {
  const { customerId } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [confirmItem, setConfirmItem] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    return api
      .getBeneficiaries(customerId)
      .then((data) => setItems(data))
      .catch((err) => enqueueSnackbar(err.message, { variant: 'error' }))
      .finally(() => setLoading(false));
  }, [customerId, enqueueSnackbar]);

  useEffect(() => {
    load();
  }, [load]);

  const verifiedCount = items.filter((b) => b.verified).length;
  const pendingCount = items.length - verifiedCount;

  const update = (key) => (e) => {
    let value = e.target.value;
    if (key === 'ifsc') value = value.toUpperCase();
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Enter the beneficiary name.';
    if (!/^\d{9,18}$/.test(form.accountNumber.trim())) next.accountNumber = 'Enter a valid account number.';
    if (form.confirmAccountNumber !== form.accountNumber) next.confirmAccountNumber = 'Account numbers do not match.';
    if (!IFSC_REGEX.test(form.ifsc.trim().toUpperCase())) next.ifsc = 'Enter a valid 11-character IFSC code.';
    if (!form.bankName) next.bankName = 'Select a bank.';
    if (form.limit && Number(form.limit) <= 0) next.limit = 'Enter a valid transfer limit.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const openForm = () => {
    setForm(emptyForm);
    setErrors({});
    setFormOpen(true);
  };

  const submit = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      await api.addBeneficiary(customerId, {
        name: form.name.trim(),
        accountNumber: form.accountNumber.trim(),
        ifsc: form.ifsc.trim().toUpperCase(),
        bankName: form.bankName,
        nickname: form.nickname.trim(),
        limit: Number(form.limit) || 50000,
      });
      enqueueSnackbar('Beneficiary added successfully.', { variant: 'success' });
      setFormOpen(false);
      load();
    } catch (err) {
      enqueueSnackbar(err.message, { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const verify = async (item) => {
    setBusyId(item.id);
    try {
      await api.verifyBeneficiary(item.id);
      enqueueSnackbar(`${item.name} verified.`, { variant: 'success' });
      load();
    } catch (err) {
      enqueueSnackbar(err.message, { variant: 'error' });
    } finally {
      setBusyId(null);
    }
  };

  const remove = async () => {
    const item = confirmItem;
    setBusyId(item.id);
    try {
      await api.removeBeneficiary(item.id);
      enqueueSnackbar(`${item.name} removed.`, { variant: 'success' });
      setConfirmItem(null);
      load();
    } catch (err) {
      enqueueSnackbar(err.message, { variant: 'error' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Box className="aus-fade-in">
      <PageHeader
        title="Beneficiaries"
        subtitle="Manage payees for IMPS, NEFT and RTGS transfers"
        action={
          <Button variant="contained" startIcon={<AddIcon />} onClick={openForm}>
            Add beneficiary
          </Button>
        }
      />

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={6} md={4}>
          <StatCard label="Total beneficiaries" value={items.length} icon={GroupsIcon} accent={brand.blue} loading={loading} footer="saved payees" />
        </Grid>
        <Grid item xs={12} sm={6} md={4}>
          <StatCard label="Verified" value={verifiedCount} icon={VerifiedUserOutlinedIcon} accent={brand.green} loading={loading} footer="ready to pay" />
        </Grid>
        <Grid item xs={12} sm={6} md={4}>
          <StatCard label="Pending verification" value={pendingCount} icon={PendingActionsIcon} accent={brand.gold} loading={loading} footer="action required" />
        </Grid>

        {!loading && items.length === 0 && (
          <Grid item xs={12}>
            <SectionCard>
              <EmptyState
                icon={PersonAddAlt1Icon}
                title="No beneficiaries yet"
                description="Add a payee to start sending money via IMPS, NEFT or RTGS."
                action={
                  <Button variant="contained" startIcon={<AddIcon />} onClick={openForm}>
                    Add beneficiary
                  </Button>
                }
              />
            </SectionCard>
          </Grid>
        )}

        {items.map((b) => (
          <Grid item xs={12} md={6} lg={4} key={b.id}>
            <Card sx={{ height: '100%' }}>
              <CardContent sx={{ p: 2.5 }}>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Avatar sx={{ bgcolor: `${brand.blue}14`, color: brand.blue, fontWeight: 700 }}>
                    {initials(b.name)}
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="subtitle1" fontWeight={700} noWrap>
                      {b.name}
                    </Typography>
                    {b.nickname && <Chip size="small" label={b.nickname} sx={{ mt: 0.5 }} />}
                  </Box>
                  <StatusChip status={b.verified ? 'VERIFIED' : 'PENDING'} />
                </Stack>

                <Divider sx={{ my: 2 }} />

                <Stack spacing={1}>
                  <InfoRow label="Bank" value={b.bankName} />
                  <InfoRow label="Account" value={`${maskAccount(b.accountNumber)} · ${b.ifsc}`} />
                  <InfoRow label="Transfer limit" value={formatINR(b.limit, { decimals: 0 })} />
                </Stack>

                <Stack direction="row" spacing={1} sx={{ mt: 2.5, flexWrap: 'wrap', gap: 1 }}>
                  <Button size="small" variant="contained" startIcon={<SendIcon />} onClick={() => navigate('/app/transfer')}>
                    Send money
                  </Button>
                  {!b.verified && (
                    <Button size="small" variant="outlined" startIcon={<VerifiedIcon />} disabled={busyId === b.id} onClick={() => verify(b)}>
                      Verify
                    </Button>
                  )}
                  <Button size="small" color="error" startIcon={<DeleteOutlineIcon />} disabled={busyId === b.id} onClick={() => setConfirmItem(b)}>
                    Remove
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Add beneficiary dialog */}
      <Dialog open={formOpen} onClose={() => setFormOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Add beneficiary</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12}>
              <TextField label="Full name" value={form.name} onChange={update('name')} error={Boolean(errors.name)} helperText={errors.name} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="Account number" value={form.accountNumber} onChange={update('accountNumber')} error={Boolean(errors.accountNumber)} helperText={errors.accountNumber} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="Confirm account number" value={form.confirmAccountNumber} onChange={update('confirmAccountNumber')} error={Boolean(errors.confirmAccountNumber)} helperText={errors.confirmAccountNumber} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="IFSC code"
                value={form.ifsc}
                onChange={update('ifsc')}
                inputProps={{ maxLength: 11 }}
                placeholder="HAPP0000123"
                error={Boolean(errors.ifsc)}
                helperText={errors.ifsc || 'Format: ABCD0123456'}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField select label="Bank name" value={form.bankName} onChange={update('bankName')} error={Boolean(errors.bankName)} helperText={errors.bankName}>
                {BANKS.map((bank) => (
                  <MenuItem key={bank} value={bank}>
                    {bank}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="Nickname" value={form.nickname} onChange={update('nickname')} placeholder="Optional" />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Transfer limit"
                type="number"
                value={form.limit}
                onChange={update('limit')}
                error={Boolean(errors.limit)}
                helperText={errors.limit}
                InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setFormOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={submit} disabled={saving}>
            {saving ? 'Saving…' : 'Add beneficiary'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Remove confirmation */}
      <Dialog open={Boolean(confirmItem)} onClose={() => setConfirmItem(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Remove beneficiary</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2">
            Remove <strong>{confirmItem?.name}</strong> ({maskAccount(confirmItem?.accountNumber)}) from your
            beneficiaries? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setConfirmItem(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={remove} disabled={busyId === confirmItem?.id}>
            Remove
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
