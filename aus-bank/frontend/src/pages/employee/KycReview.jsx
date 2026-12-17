import { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Divider,
  Grid,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import DocumentScannerIcon from '@mui/icons-material/DocumentScanner';
import HourglassBottomIcon from '@mui/icons-material/HourglassBottom';
import CancelIcon from '@mui/icons-material/Cancel';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import { useSnackbar } from 'notistack';

import PageHeader from '../../components/PageHeader';
import SectionCard from '../../components/SectionCard';
import StatCard from '../../components/StatCard';
import StatusChip from '../../components/StatusChip';
import EmptyState from '../../components/EmptyState';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { timeAgo } from '../../utils/format';

export default function KycReview() {
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);
  const [selected, setSelected] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [verifiedToday, setVerifiedToday] = useState(0);
  const [rejectedToday, setRejectedToday] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getKycQueue()
      .then((res) => {
        if (!active) return;
        setItems(res);
        setSelected(res[0] || null);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const handleDecision = async (decision) => {
    if (!selected) return;
    setSubmitting(true);
    try {
      await api.decideKyc(selected.id, decision, remarks);
      enqueueSnackbar(`Document ${decision === 'VERIFIED' ? 'verified' : 'rejected'}`, {
        variant: decision === 'VERIFIED' ? 'success' : 'warning',
      });
      const remaining = items.filter((i) => i.id !== selected.id);
      setItems(remaining);
      setSelected(remaining[0] || null);
      setRemarks('');
      if (decision === 'VERIFIED') setVerifiedToday((v) => v + 1);
      else setRejectedToday((v) => v + 1);
    } catch (err) {
      enqueueSnackbar(err.message || 'Action failed. Please try again.', { variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box className="aus-fade-in">
      <PageHeader title="KYC Verification" subtitle="Verify customer identity documents" />

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={4}>
          <StatCard label="Pending" value={items.length} icon={HourglassBottomIcon} accent={brand.gold} footer="awaiting review" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={4}>
          <StatCard label="Verified today" value={verifiedToday} icon={VerifiedUserIcon} accent={brand.green} footer="this session" loading={loading} />
        </Grid>
        <Grid item xs={12} sm={4}>
          <StatCard label="Rejected" value={rejectedToday} icon={CancelIcon} accent={brand.red} footer="this session" loading={loading} />
        </Grid>

        <Grid item xs={12}>
          {!loading && items.length === 0 ? (
            <SectionCard>
              <EmptyState
                icon={VerifiedUserIcon}
                title="All caught up — no documents pending verification"
                description="New submissions will appear in this queue automatically."
              />
            </SectionCard>
          ) : (
            <Grid container spacing={2.5}>
              <Grid item xs={12} md={4}>
                <SectionCard title="Pending documents" subtitle={`${items.length} in queue`} noPadding>
                  <List sx={{ py: 0 }}>
                    {items.map((doc, idx) => (
                      <Box key={doc.id}>
                        <ListItemButton
                          selected={selected?.id === doc.id}
                          onClick={() => {
                            setSelected(doc);
                            setRemarks('');
                          }}
                        >
                          <ListItemText
                            primary={
                              <Typography variant="body2" fontWeight={700}>
                                {doc.customerName}
                              </Typography>
                            }
                            secondary={
                              <Typography variant="caption" color="text.secondary">
                                {doc.docType} · {timeAgo(doc.uploadedAt)}
                              </Typography>
                            }
                          />
                        </ListItemButton>
                        {idx < items.length - 1 && <Divider component="li" />}
                      </Box>
                    ))}
                  </List>
                </SectionCard>
              </Grid>

              <Grid item xs={12} md={8}>
                <SectionCard title="Document review" subtitle={selected?.customerName} sx={{ height: '100%' }}>
                  {selected && (
                    <Stack spacing={2.5}>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <StatusChip status={selected.status} />
                        <Typography variant="body2" color="text.secondary">
                          {selected.docType}
                        </Typography>
                      </Stack>

                      <Box
                        sx={{
                          display: 'grid',
                          placeItems: 'center',
                          gap: 1,
                          py: 6,
                          borderRadius: 3,
                          border: `1.5px dashed ${brand.border}`,
                          bgcolor: brand.canvas,
                          textAlign: 'center',
                        }}
                      >
                        <DocumentScannerIcon sx={{ fontSize: 48, color: brand.slate }} />
                        <Typography variant="subtitle1" fontWeight={700}>
                          {selected.docType}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {selected.fileName || `${selected.docType.replace(/\s+/g, '_').toLowerCase()}.pdf`}
                        </Typography>
                        <Typography variant="body2" sx={{ fontFamily: 'monospace', mt: 0.5 }}>
                          {selected.docNumber}
                        </Typography>
                      </Box>

                      <TextField
                        label="Remarks"
                        placeholder="Add verification notes (optional)"
                        multiline
                        minRows={2}
                        value={remarks}
                        onChange={(e) => setRemarks(e.target.value)}
                      />

                      <Stack direction="row" spacing={1.5}>
                        <Button
                          variant="contained"
                          color="success"
                          disabled={submitting}
                          onClick={() => handleDecision('VERIFIED')}
                        >
                          Verify
                        </Button>
                        <Button
                          variant="outlined"
                          color="error"
                          disabled={submitting}
                          onClick={() => handleDecision('REJECTED')}
                        >
                          Reject
                        </Button>
                      </Stack>
                    </Stack>
                  )}
                </SectionCard>
              </Grid>
            </Grid>
          )}
        </Grid>
      </Grid>
    </Box>
  );
}
