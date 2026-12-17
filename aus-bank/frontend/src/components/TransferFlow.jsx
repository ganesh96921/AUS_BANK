﻿import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Divider,
  Grid,
  InputAdornment,
  Stack,
  Step,
  StepLabel,
  Stepper,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import VerifiedIcon from '@mui/icons-material/Verified';
import DownloadIcon from '@mui/icons-material/Download';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import SendIcon from '@mui/icons-material/Send';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { useSnackbar } from 'notistack';

import PageHeader from './PageHeader';
import AccountNumber from './AccountNumber';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { brand } from '../theme';
import { roleHome } from '../config/navigation';
import { formatINR, formatDateTime, maskAccount } from '../utils/format';

const STEPS = ['Transfer details', 'Review & confirm', 'Success'];
const CHANNELS = ['IMPS', 'NEFT', 'RTGS'];
const QUICK_AMOUNTS = [1000, 5000, 10000, 25000];

const DEMO_MODE = import.meta.env.VITE_DEMO_TRANSFER === 'true';

const accountTypeLabel = (type) =>
  ({ SAVINGS: 'Savings Account', CURRENT: 'Current Account', SALARY: 'Salary Account' }[type] ||
    type ||
    'Account');

const holderLabel = (role) =>
  ({ CUSTOMER: 'Customer', EMPLOYEE: 'Employee', ADMIN: 'Administrator' }[role] || role || 'Account');

const TRANSFER_TYPE_LABEL = {
  OWN_ACCOUNT: 'Own account → own account',
  CUSTOMER_TO_CUSTOMER: 'Customer → Customer',
  CUSTOMER_TO_EMPLOYEE: 'Customer → Employee',
  EMPLOYEE_TO_CUSTOMER: 'Employee → Customer',
};

function newIdempotencyKey() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function InfoRow({ label, value, strong }) {
  return (
    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={2}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={strong ? 800 : 600} sx={{ textAlign: 'right' }}>
        {value}
      </Typography>
    </Stack>
  );
}

/**
 * Shared account-to-account transfer flow used by the Customer and Employee
 * portals. Renders three screens — entry, confirmation and success — and talks
 * to the backend validate/preview/confirm APIs. When VITE_DEMO_TRANSFER is true
 * the confirmation is simulated and clearly labelled as such.
 */
export default function TransferFlow({ role: roleProp }) {
  const { user, role: authRole, customerId } = useAuth();
  const role = roleProp || authRole;
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();

  const [step, setStep] = useState(0);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [accounts, setAccounts] = useState([]);

  const [sourceId, setSourceId] = useState('');
  const [beneficiaryNumber, setBeneficiaryNumber] = useState('');
  const [beneficiary, setBeneficiary] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [beneficiaryError, setBeneficiaryError] = useState('');

  const [amount, setAmount] = useState('');
  const [remark, setRemark] = useState('');
  const [channel, setChannel] = useState('IMPS');

  const [preview, setPreview] = useState(null);
  const [preparing, setPreparing] = useState(false);

  const [otpCode, setOtpCode] = useState('');
  const [otpNotice, setOtpNotice] = useState(null);
  const [sendingOtp, setSendingOtp] = useState(false);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey());
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    let active = true;
    setLoadingAccounts(true);
    api
      .getAccounts(customerId)
      .then((res) => {
        if (!active) return;
        setAccounts(res.accounts || []);
        if (res.accounts?.[0]) setSourceId(res.accounts[0].id);
      })
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoadingAccounts(false));
    return () => {
      active = false;
    };
  }, [customerId]);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === sourceId) || null,
    [accounts, sourceId],
  );
  const amountValue = Number(amount) || 0;
  const insufficient = selectedAccount ? amountValue > selectedAccount.availableBalance : false;
  const amountError = amount
    ? amountValue <= 0
      ? 'Enter an amount greater than zero.'
      : insufficient
        ? 'Amount exceeds the available balance.'
        : ''
    : '';

  const fail = (message) => {
    setError(message);
    enqueueSnackbar(message, { variant: 'warning' });
  };

  const verifyBeneficiary = async () => {
    const number = beneficiaryNumber.trim();
    if (!/^\d{9,18}$/.test(number)) {
      setBeneficiaryError('Enter a valid account number (9-18 digits).');
      setBeneficiary(null);
      return;
    }
    setBeneficiaryError('');
    try {
      setVerifying(true);
      const res = await api.validateBeneficiary(number);
      setBeneficiary(res);
      enqueueSnackbar(`Account verified: ${res.name}`, { variant: 'success' });
    } catch (e) {
      setBeneficiary(null);
      setBeneficiaryError(e.message);
    } finally {
      setVerifying(false);
    }
  };

  const goToReview = async () => {
    if (!sourceId) return fail('Select a source account.');
    if (!beneficiary) return fail('Verify the beneficiary account before continuing.');
    if (amountValue <= 0) return fail('Enter a transfer amount.');
    if (insufficient) return fail('Amount exceeds the available balance.');
    try {
      setError('');
      setPreparing(true);
      const res = await api.previewTransfer({
        sourceAccountId: sourceId,
        beneficiaryAccountNumber: beneficiary.accountNumber,
        amount: amountValue,
        channel,
      });
      setPreview(res);
      setIdempotencyKey(newIdempotencyKey());
      setStep(1);
    } catch (e) {
      fail(e.message);
    } finally {
      setPreparing(false);
    }
  };

  const sendOtp = async () => {
    try {
      setSendingOtp(true);
      const res = await api.requestTransferOtp();
      setOtpNotice(res);
      enqueueSnackbar(res.message, { variant: res.devCode ? 'info' : 'success' });
    } catch (e) {
      enqueueSnackbar(e.message, { variant: 'error' });
    } finally {
      setSendingOtp(false);
    }
  };

  const buildDemoReceipt = () => ({
    id: 'DEMO',
    reference: 'DEMO' + Date.now().toString(36).toUpperCase(),
    status: 'SUCCESS',
    transferType: preview.transferType,
    amount: preview.amount,
    fee: preview.fee,
    totalDebit: preview.totalDebit,
    currency: preview.currency,
    remark,
    channel,
    sourceAccountNumber: preview.source.accountNumber,
    sourceHolderName: preview.source.holderName,
    beneficiaryAccountNumber: preview.beneficiary.accountNumber,
    beneficiaryName: preview.beneficiary.name,
    beneficiaryType: preview.beneficiary.holderType,
    createdAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
    message: 'Simulated confirmation only.',
    demo: true,
  });

  const confirm = async () => {
    if (preview.otpRequired && !otpCode.trim()) {
      return fail('Enter the one-time code to authorise this transfer.');
    }
    try {
      setSubmitting(true);
      setError('');
      if (DEMO_MODE) {
        // Demo mode never touches the backend or any balance.
        await new Promise((r) => setTimeout(r, 900));
        setReceipt(buildDemoReceipt());
        enqueueSnackbar('Simulated transfer confirmed', { variant: 'success' });
      } else {
        const res = await api.confirmTransfer({
          sourceAccountId: sourceId,
          beneficiaryAccountNumber: preview.beneficiary.accountNumber,
          amount: preview.amount,
          remark,
          channel,
          idempotencyKey,
          otpCode: otpCode.trim() || null,
        });
        setReceipt(res);
        enqueueSnackbar('Transfer successful', { variant: 'success' });
      }
      setStep(2);
    } catch (e) {
      fail(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const resetFlow = () => {
    setStep(0);
    setBeneficiaryNumber('');
    setBeneficiary(null);
    setBeneficiaryError('');
    setAmount('');
    setRemark('');
    setChannel('IMPS');
    setPreview(null);
    setOtpCode('');
    setOtpNotice(null);
    setError('');
    setReceipt(null);
    setIdempotencyKey(newIdempotencyKey());
  };

  const downloadReceipt = async () => {
    try {
      let ledger = [];
      if (!DEMO_MODE && receipt?.id && receipt.id !== 'DEMO') {
        const data = await api.getTransferReceipt(receipt.id);
        ledger = data.ledger || [];
      }
      const lines = [
        'AUS BANK — Transfer Receipt',
        '----------------------------------------',
        `Reference        : ${receipt.reference}`,
        `Status           : ${receipt.status}`,
        `Date & time      : ${formatDateTime(receipt.completedAt || receipt.createdAt)}`,
        `Transfer type    : ${TRANSFER_TYPE_LABEL[receipt.transferType] || receipt.transferType}`,
        `Channel          : ${receipt.channel}`,
        '',
        `From holder      : ${receipt.sourceHolderName}`,
        `From account     : ${maskAccount(receipt.sourceAccountNumber)}`,
        `Beneficiary      : ${receipt.beneficiaryName}`,
        `Beneficiary A/C  : ${maskAccount(receipt.beneficiaryAccountNumber)}`,
        '',
        `Amount           : ${formatINR(receipt.amount)}`,
        `Transaction fee  : ${formatINR(receipt.fee)}`,
        `Total debit      : ${formatINR(receipt.totalDebit)}`,
        `Remark           : ${receipt.remark || '—'}`,
      ];
      if (receipt.demo) {
        lines.push('', 'Simulated confirmation only. No account was debited or credited.');
      }
      if (ledger.length) {
        lines.push('', 'General Ledger journals:');
        ledger.forEach((l) =>
          lines.push(`  ${l.entryType.padEnd(6)} ${maskAccount(l.accountNumber)}  ${formatINR(l.amount)}`),
        );
      }
      const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `AUS-receipt-${receipt.reference}.txt`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      enqueueSnackbar(e.message, { variant: 'error' });
    }
  };

  const description = role === 'EMPLOYEE'
    ? 'Transfer from your own account to a customer account'
    : 'IMPS, NEFT and RTGS account-to-account transfers';

  return (
    <Box className="aus-fade-in">
      <PageHeader title="Send Money" subtitle={description} />

      <Card sx={{ p: { xs: 2, md: 3 }, maxWidth: 900, mx: 'auto' }}>
        <Stepper activeStep={step} alternativeLabel sx={{ mb: 3 }}>
          {STEPS.map((label) => (
            <Step key={label}>
              <StepLabel>{label}</StepLabel>
            </Step>
          ))}
        </Stepper>

        {DEMO_MODE && step < 2 && (
          <Alert severity="info" icon={<InfoOutlinedIcon />} sx={{ mb: 2 }}>
            Demo mode is on — confirming will not debit or credit any account.
          </Alert>
        )}

        {error && (
          <Alert severity="error" sx={{ mb: 2.5 }} onClose={() => setError('')}>
            {error}
          </Alert>
        )}

        {/* --------------------------------- Entry -------------------------------- */}
        {step === 0 && (
          <Stack spacing={3}>
            <Box>
              <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>
                Select source account
              </Typography>
              {loadingAccounts ? (
                <Stack alignItems="center" py={3}>
                  <CircularProgress size={26} />
                </Stack>
              ) : accounts.length === 0 ? (
                <Alert severity="warning">
                  You do not have an account available to transfer from. Please contact your branch.
                </Alert>
              ) : (
                <Grid container spacing={2}>
                  {accounts.map((acc) => {
                    const selected = acc.id === sourceId;
                    return (
                      <Grid item xs={12} sm={6} key={acc.id}>
                        <Box
                          onClick={() => setSourceId(acc.id)}
                          sx={{
                            cursor: 'pointer',
                            p: 2,
                            borderRadius: 3,
                            border: `1px solid ${selected ? brand.blue : brand.border}`,
                            bgcolor: selected ? `${brand.blue}0D` : '#fff',
                            transition: 'all .16s ease',
                            '&:hover': { borderColor: brand.blue },
                          }}
                        >
                          <Typography variant="body2" fontWeight={700}>
                            {accountTypeLabel(acc.type)}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            <AccountNumber value={acc.accountNumber} variant="caption" sx={{ color: 'inherit' }} /> · {acc.branch}
                          </Typography>
                          <Typography variant="subtitle1" fontWeight={800} sx={{ mt: 1 }}>
                            {formatINR(acc.availableBalance)}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            Available balance
                          </Typography>
                        </Box>
                      </Grid>
                    );
                  })}
                </Grid>
              )}
            </Box>

            <Box>
              <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>
                Beneficiary account
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="flex-start">
                <TextField
                  label="Beneficiary account number"
                  value={beneficiaryNumber}
                  onChange={(e) => {
                    setBeneficiaryNumber(e.target.value.replace(/[^\d]/g, ''));
                    setBeneficiary(null);
                  }}
                  error={Boolean(beneficiaryError)}
                  helperText={beneficiaryError}
                  inputProps={{ inputMode: 'numeric', maxLength: 18 }}
                />
                <Button
                  variant="outlined"
                  onClick={verifyBeneficiary}
                  disabled={verifying}
                  startIcon={verifying ? <CircularProgress size={16} color="inherit" /> : <VerifiedIcon />}
                  sx={{ minWidth: 150, height: 40 }}
                >
                  Verify account
                </Button>
              </Stack>

              {beneficiary && (
                <Box
                  sx={{
                    mt: 1.5,
                    p: 2,
                    borderRadius: 3,
                    border: `1px solid ${brand.green}55`,
                    bgcolor: `${brand.green}0D`,
                  }}
                >
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                    <Chip size="small" icon={<VerifiedIcon />} label="Verified" color="success" />
                    <Typography variant="body2" fontWeight={700}>
                      {beneficiary.name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {holderLabel(beneficiary.holderType)} · {accountTypeLabel(beneficiary.accountType)} ·{' '}
                      {maskAccount(beneficiary.accountNumber)}
                    </Typography>
                  </Stack>
                </Box>
              )}
            </Box>

            <Grid container spacing={2}>
              <Grid item xs={12} sm={7}>
                <TextField
                  label="Amount"
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  error={Boolean(amountError)}
                  helperText={
                    amountError ||
                    (selectedAccount ? `Available ${formatINR(selectedAccount.availableBalance)}` : '')
                  }
                  InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }}
                />
                <Stack direction="row" spacing={1} sx={{ mt: 1.5 }} flexWrap="wrap" useFlexGap>
                  {QUICK_AMOUNTS.map((v) => (
                    <Chip
                      key={v}
                      label={formatINR(v, { decimals: 0 })}
                      variant={amountValue === v ? 'filled' : 'outlined'}
                      color={amountValue === v ? 'primary' : 'default'}
                      onClick={() => setAmount(String(v))}
                    />
                  ))}
                </Stack>
              </Grid>
              <Grid item xs={12} sm={5}>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                  Transfer mode
                </Typography>
                <ToggleButtonGroup exclusive size="small" value={channel} onChange={(_, v) => v && setChannel(v)}>
                  {CHANNELS.map((c) => (
                    <ToggleButton key={c} value={c} sx={{ px: 2.5 }}>
                      {c}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
              </Grid>
            </Grid>

            <TextField
              label="Payment remark (optional)"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              multiline
              minRows={2}
            />

            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Button startIcon={<ArrowBackIcon />} onClick={() => navigate(roleHome[role] || '/')}>
                Cancel
              </Button>
              <Button
                variant="contained"
                endIcon={<ArrowForwardIcon />}
                onClick={goToReview}
                disabled={preparing || loadingAccounts || accounts.length === 0}
                startIcon={preparing ? <CircularProgress size={18} color="inherit" /> : undefined}
              >
                Review transfer
              </Button>
            </Stack>
          </Stack>
        )}

        {/* ------------------------------ Confirmation ----------------------------- */}
        {step === 1 && preview && (
          <Box sx={{ maxWidth: 600, mx: 'auto' }}>
            <Typography variant="h6" fontWeight={800} sx={{ mb: 0.5 }}>
              Review Transfer Details
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
              Verify the beneficiary details before confirming your transfer.
            </Typography>

            <Box
              sx={{
                p: 2.5,
                borderRadius: 3,
                textAlign: 'center',
                mb: 2.5,
                background: `linear-gradient(135deg, ${brand.navy} 0%, ${brand.navyDeep} 100%)`,
                color: '#fff',
              }}
            >
              <Typography variant="overline" sx={{ opacity: 0.8 }}>
                Transfer Amount
              </Typography>
              <Typography variant="h3" fontWeight={800} sx={{ letterSpacing: '-0.02em' }}>
                {formatINR(preview.amount)}
              </Typography>
            </Box>

            <Stack spacing={2.5}>
              <Box>
                <Typography variant="overline" color="text.secondary">
                  From Account
                </Typography>
                <Stack spacing={1} sx={{ mt: 0.75 }}>
                  <InfoRow label="Account holder" value={preview.source.holderName} />
                  <InfoRow label="Account number" value={<AccountNumber value={preview.source.accountNumber} variant="body2" />} />
                  <InfoRow
                    label="Available balance"
                    value={formatINR(preview.source.availableBalance)}
                  />
                </Stack>
              </Box>

              <Divider />

              <Box>
                <Typography variant="overline" color="text.secondary">
                  Beneficiary Details
                </Typography>
                <Stack spacing={1} sx={{ mt: 0.75 }}>
                  <InfoRow label="Beneficiary name" value={preview.beneficiary.name} />
                  <InfoRow label="Account number" value={<AccountNumber value={preview.beneficiary.accountNumber} variant="body2" />} />
                  <InfoRow
                    label="Account type"
                    value={`${holderLabel(preview.beneficiary.holderType)} · ${accountTypeLabel(
                      preview.beneficiary.accountType,
                    )}`}
                  />
                </Stack>
              </Box>

              <Divider />

              <Box>
                <Typography variant="overline" color="text.secondary">
                  Payment Information
                </Typography>
                <Stack spacing={1} sx={{ mt: 0.75 }}>
                  <InfoRow label="Transfer type" value="Account-to-Account" />
                  <InfoRow
                    label="Transfer route"
                    value={TRANSFER_TYPE_LABEL[preview.transferType] || preview.transferType}
                  />
                  <InfoRow label="Remark" value={remark || '—'} />
                  <InfoRow label="Transaction fee" value={formatINR(preview.fee)} />
                  <InfoRow label="Total debit amount" value={formatINR(preview.totalDebit)} strong />
                </Stack>
              </Box>
            </Stack>

            {preview.otpRequired && (
              <Box sx={{ mt: 2.5, p: 2, borderRadius: 3, border: `1px solid ${brand.border}`, bgcolor: brand.canvas }}>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                  One-time code required
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                  This transfer exceeds the security threshold. Request a code to authorise it.
                </Typography>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="flex-start">
                  <TextField
                    label="One-time code"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/[^\d]/g, ''))}
                    inputProps={{ inputMode: 'numeric', maxLength: 6 }}
                  />
                  <Button
                    variant="outlined"
                    onClick={sendOtp}
                    disabled={sendingOtp}
                    startIcon={sendingOtp ? <CircularProgress size={16} color="inherit" /> : undefined}
                    sx={{ minWidth: 140, height: 40 }}
                  >
                    Send code
                  </Button>
                </Stack>
                {otpNotice?.devCode && (
                  <Alert severity="info" sx={{ mt: 1.5 }}>
                    Demo code: <strong>{otpNotice.devCode}</strong>
                  </Alert>
                )}
              </Box>
            )}

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 3 }}>
              <Button
                variant="outlined"
                color="inherit"
                onClick={() => {
                  setError('');
                  setStep(0);
                }}
                disabled={submitting}
              >
                Cancel Transfer
              </Button>
              <Button
                variant="contained"
                onClick={confirm}
                disabled={submitting}
                startIcon={submitting ? <CircularProgress size={18} color="inherit" /> : <SendIcon />}
                sx={{ flexGrow: 1 }}
              >
                Confirm Transfer
              </Button>
            </Stack>
          </Box>
        )}

        {/* -------------------------------- Success -------------------------------- */}
        {step === 2 && receipt && (
          <Box sx={{ maxWidth: 600, mx: 'auto' }}>
            <Box sx={{ textAlign: 'center', py: 1 }}>
              <Box
                sx={{
                  width: 72,
                  height: 72,
                  borderRadius: '50%',
                  bgcolor: `${brand.green}14`,
                  color: brand.green,
                  display: 'grid',
                  placeItems: 'center',
                  mx: 'auto',
                  mb: 2,
                }}
              >
                <CheckCircleIcon sx={{ fontSize: 40 }} />
              </Box>
              <Typography variant="h5" fontWeight={800}>
                {receipt.demo ? 'Demo Transfer Successful' : 'Transfer Successful'}
              </Typography>
              <Typography variant="h3" fontWeight={800} sx={{ mt: 1, letterSpacing: '-0.02em' }}>
                {formatINR(receipt.amount)}
              </Typography>
              <Chip label={receipt.status} color="success" size="small" sx={{ mt: 1 }} />
            </Box>

            {receipt.demo && (
              <Alert severity="info" icon={<InfoOutlinedIcon />} sx={{ mt: 2 }}>
                Simulated confirmation only. No account was debited or credited.
              </Alert>
            )}

            <Divider sx={{ my: 2.5 }} />

            <Stack spacing={1.75}>
              <InfoRow label="Reference number" value={receipt.reference} strong />
              <InfoRow label="Date & time" value={formatDateTime(receipt.completedAt || receipt.createdAt)} />
              <InfoRow
                label="Sender account"
                value={`${receipt.sourceHolderName} · ${maskAccount(receipt.sourceAccountNumber)}`}
              />
              <InfoRow
                label="Receiver account"
                value={`${receipt.beneficiaryName} · ${maskAccount(receipt.beneficiaryAccountNumber)}`}
              />
              <InfoRow label="Transaction fee" value={formatINR(receipt.fee)} />
              <InfoRow label="Total debit" value={formatINR(receipt.totalDebit)} strong />
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 3 }}>
              <Button variant="outlined" startIcon={<DownloadIcon />} onClick={downloadReceipt}>
                Download Receipt
              </Button>
              <Button variant="outlined" onClick={resetFlow}>
                Make another transfer
              </Button>
              <Button variant="contained" onClick={() => navigate(roleHome[role] || '/')}>
                Back to Dashboard
              </Button>
            </Stack>
          </Box>
        )}
      </Card>
    </Box>
  );
}
