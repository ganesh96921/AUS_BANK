import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  LinearProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useSnackbar } from 'notistack';
import AddIcon from '@mui/icons-material/Add';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import HourglassBottomIcon from '@mui/icons-material/HourglassBottom';
import CancelIcon from '@mui/icons-material/Cancel';
import BadgeIcon from '@mui/icons-material/Badge';
import FingerprintIcon from '@mui/icons-material/Fingerprint';
import PublicIcon from '@mui/icons-material/Public';
import DirectionsCarIcon from '@mui/icons-material/DirectionsCar';
import HowToVoteIcon from '@mui/icons-material/HowToVote';

import PageHeader from '../../components/PageHeader';
import SectionCard from '../../components/SectionCard';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatDate } from '../../utils/format';

const DOC_TYPES = [
  { type: 'PAN Card', icon: BadgeIcon },
  { type: 'Aadhaar', icon: FingerprintIcon },
  { type: 'Passport', icon: PublicIcon },
  { type: 'Driving Licence', icon: DirectionsCarIcon },
  { type: 'Voter ID', icon: HowToVoteIcon },
];

const SEVERITY_COLOR = {
  success: brand.green,
  info: brand.blue,
  warning: brand.gold,
  error: brand.red,
};

const maskDocNumber = (docType, docNumber) => {
  const value = String(docNumber || '');
  if (!value) return '—';
  if (docType !== 'Aadhaar') return value;
  const digits = value.replace(/\s+/g, '');
  if (digits.length < 4) return value;
  return `XXXX XXXX ${digits.slice(-4)}`;
};

export default function Kyc() {
  const { customerId } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({ verified: 0, pending: 0, rejected: 0 });
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ docType: 'PAN Card', docNumber: '', fileName: '' });

  const load = useCallback(() => {
    setLoading(true);
    api
      .getKyc(customerId)
      .then((res) => {
        setItems(res.items);
        setSummary(res.summary);
      })
      .finally(() => setLoading(false));
  }, [customerId]);

  useEffect(() => {
    load();
  }, [load]);

  const total = DOC_TYPES.length;
  const verifiedCount = summary.verified || 0;
  const progress = Math.round((verifiedCount / total) * 100);

  const overall = useMemo(() => {
    if (loading) return { severity: 'info', text: 'Checking your KYC status…' };
    if (summary.pending > 0) return { severity: 'info', text: 'Verification in progress' };
    if (summary.rejected > 0) return { severity: 'error', text: 'Action required — a document was rejected' };
    if (verifiedCount >= total) return { severity: 'success', text: 'Fully verified' };
    return { severity: 'warning', text: 'Some documents are still required' };
  }, [loading, summary, verifiedCount, total]);

  const latestByType = useMemo(() => {
    const map = {};
    items.forEach((doc) => {
      const existing = map[doc.docType];
      if (!existing || new Date(doc.uploadedAt) > new Date(existing.uploadedAt)) map[doc.docType] = doc;
    });
    return map;
  }, [items]);

  const openUpload = (docType = 'PAN Card') => {
    setForm({ docType, docNumber: '', fileName: '' });
    setOpen(true);
  };

  const onFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      enqueueSnackbar('File must be 5 MB or smaller.', { variant: 'warning' });
      return;
    }
    setForm((prev) => ({ ...prev, fileName: file.name }));
  };

  const submitUpload = async () => {
    if (!form.docType) {
      enqueueSnackbar('Please select a document type.', { variant: 'warning' });
      return;
    }
    setSubmitting(true);
    try {
      await api.uploadKyc(customerId, {
        docType: form.docType,
        docNumber: form.docNumber,
        fileName: form.fileName,
      });
      enqueueSnackbar('Document submitted for verification', { variant: 'success' });
      setOpen(false);
      load();
    } catch (err) {
      enqueueSnackbar(err.message || 'Upload failed. Please try again.', { variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    { field: 'docType', header: 'Document type', minWidth: 160 },
    {
      field: 'docNumber',
      header: 'Document no',
      minWidth: 170,
      render: (row) => (
        <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
          {maskDocNumber(row.docType, row.docNumber)}
        </Typography>
      ),
    },
    {
      field: 'status',
      header: 'Status',
      align: 'center',
      render: (row) => <StatusChip status={row.status} />,
    },
    { field: 'uploadedAt', header: 'Uploaded', minWidth: 130, render: (row) => formatDate(row.uploadedAt) },
    { field: 'verifiedBy', header: 'Verified by', minWidth: 130, render: (row) => row.verifiedBy || '—' },
    { field: 'remarks', header: 'Remarks', minWidth: 220, render: (row) => row.remarks || '—' },
  ];

  const accent = SEVERITY_COLOR[overall.severity];

  return (
    <Box className="aus-fade-in">
      <PageHeader
        title="KYC Verification"
        subtitle="Upload and track your identity documents"
        action={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => openUpload()}>
            Upload document
          </Button>
        }
      />

      <Stack spacing={2.5}>
        {/* Overall status banner */}
        <Card sx={{ bgcolor: `${accent}0F`, border: `1px solid ${accent}33` }}>
          <CardContent sx={{ p: 2.5 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} justifyContent="space-between">
              <Box>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Overall KYC status
                </Typography>
                <Typography variant="h6" fontWeight={800} sx={{ color: accent, mt: 0.5 }}>
                  {overall.text}
                </Typography>
              </Box>
              <Typography variant="h5" fontWeight={800} sx={{ color: accent }}>
                {progress}%
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={progress}
              sx={{
                mt: 2,
                height: 8,
                borderRadius: 4,
                bgcolor: `${accent}22`,
                '& .MuiLinearProgress-bar': { bgcolor: accent, borderRadius: 4 },
              }}
            />
            <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
              {verifiedCount} of {total} required documents verified
            </Typography>
          </CardContent>
        </Card>

        {/* Summary tiles */}
        <Grid container spacing={2.5}>
          <Grid item xs={12} sm={4}>
            <StatCard label="Verified" value={summary.verified || 0} icon={VerifiedUserIcon} accent={brand.green} footer="documents approved" loading={loading} />
          </Grid>
          <Grid item xs={12} sm={4}>
            <StatCard label="Pending" value={summary.pending || 0} icon={HourglassBottomIcon} accent={brand.gold} footer="awaiting review" loading={loading} />
          </Grid>
          <Grid item xs={12} sm={4}>
            <StatCard label="Rejected" value={summary.rejected || 0} icon={CancelIcon} accent={brand.red} footer="need re-upload" loading={loading} />
          </Grid>
        </Grid>

        <Alert severity="info" icon={false} sx={{ borderRadius: 3 }}>
          Most documents are verified within 24 hours. You will receive a notification once an officer completes the review.
        </Alert>

        {/* Document type cards */}
        <Box>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>
            Required documents
          </Typography>
          <Grid container spacing={2.5}>
            {DOC_TYPES.map((entry) => {
              const Icon = entry.icon;
              const doc = latestByType[entry.type];
              return (
                <Grid item xs={12} sm={6} lg={4} key={entry.type}>
                  <Card
                    sx={{
                      height: '100%',
                      borderStyle: doc ? 'solid' : 'dashed',
                      borderColor: doc ? brand.border : '#C7D0DE',
                      bgcolor: doc ? '#FFFFFF' : brand.canvas,
                    }}
                  >
                    <CardContent sx={{ p: 2.5 }}>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Avatar sx={{ bgcolor: `${brand.blue}14`, color: brand.blue, width: 40, height: 40 }}>
                          <Icon fontSize="small" />
                        </Avatar>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="subtitle2" fontWeight={700}>
                            {entry.type}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {doc ? `Updated ${formatDate(doc.uploadedAt)}` : 'Not uploaded'}
                          </Typography>
                        </Box>
                        {doc && <StatusChip status={doc.status} />}
                      </Stack>

                      {doc ? (
                        <Box sx={{ mt: 2 }}>
                          <Stack spacing={0.75}>
                            <Stack direction="row" justifyContent="space-between" spacing={2}>
                              <Typography variant="caption" color="text.secondary">Document no</Typography>
                              <Typography variant="caption" fontWeight={600} sx={{ fontFamily: 'monospace' }}>
                                {maskDocNumber(doc.docType, doc.docNumber)}
                              </Typography>
                            </Stack>
                            <Stack direction="row" justifyContent="space-between" spacing={2}>
                              <Typography variant="caption" color="text.secondary">Verified by</Typography>
                              <Typography variant="caption" fontWeight={600}>{doc.verifiedBy || '—'}</Typography>
                            </Stack>
                          </Stack>
                          {doc.remarks && (
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5, fontStyle: 'italic' }}>
                              “{doc.remarks}”
                            </Typography>
                          )}
                          <Button size="small" variant="outlined" sx={{ mt: 2 }} onClick={() => openUpload(entry.type)}>
                            Re-upload
                          </Button>
                        </Box>
                      ) : (
                        <Box sx={{ mt: 2 }}>
                          <Typography variant="caption" color="text.secondary">
                            Upload a clear copy to verify your {entry.type}.
                          </Typography>
                          <Button size="small" variant="contained" startIcon={<AddIcon />} sx={{ mt: 1.5 }} onClick={() => openUpload(entry.type)}>
                            Upload
                          </Button>
                        </Box>
                      )}
                    </CardContent>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        </Box>

        {/* All submissions */}
        <SectionCard title="All submissions" subtitle="Every document you have sent for verification" noPadding>
          <DataTable columns={columns} rows={items} loading={loading} emptyMessage="You have not submitted any documents yet." />
        </SectionCard>
      </Stack>

      {/* Upload dialog */}
      <Dialog open={open} onClose={() => !submitting && setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 700 }}>Upload document</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <TextField select label="Document type" value={form.docType} onChange={(e) => setForm((p) => ({ ...p, docType: e.target.value }))}>
              {DOC_TYPES.map((entry) => (
                <MenuItem key={entry.type} value={entry.type}>
                  {entry.type}
                </MenuItem>
              ))}
            </TextField>
            <TextField label="Document number" value={form.docNumber} onChange={(e) => setForm((p) => ({ ...p, docNumber: e.target.value }))} placeholder="e.g. ABCDE1234F" />
            <Box
              component="label"
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 0.5,
                p: 3,
                borderRadius: 2,
                border: `1px dashed ${brand.border}`,
                bgcolor: brand.canvas,
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'all .18s ease',
                '&:hover': { borderColor: brand.blue, bgcolor: `${brand.blue}0A` },
              }}
            >
              <input type="file" hidden accept=".pdf,.jpg,.png" onChange={onFileChange} />
              <CloudUploadIcon sx={{ color: form.fileName ? brand.green : brand.slate }} />
              <Typography variant="body2" fontWeight={600}>
                {form.fileName || 'Click to choose a file'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                PDF, JPG or PNG · up to 5 MB
              </Typography>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setOpen(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="contained" onClick={submitUpload} disabled={submitting}>
            Submit for verification
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
