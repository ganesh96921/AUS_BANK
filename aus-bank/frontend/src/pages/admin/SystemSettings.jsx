import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  InputAdornment,
  Slider,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import DeleteForeverIcon from '@mui/icons-material/DeleteForever';
import { useSnackbar } from 'notistack';

import PageHeader from '../../components/PageHeader';
import SectionCard from '../../components/SectionCard';
import { api } from '../../services/api';
import { brand } from '../../theme';

const DEFAULTS = {
  dailyImpsLimit: 200000,
  dailyNeftLimit: 1000000,
  otpRequiredAbove: 10000,
  twoFactorEnabled: true,
  maintenanceMode: false,
  fraudAutoHoldScore: 85,
};

export default function SystemSettings() {
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(DEFAULTS);
  const [draft, setDraft] = useState(DEFAULTS);
  const [notifications, setNotifications] = useState({ email: true, sms: true, digests: false });
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDemo, setConfirmDemo] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getSettings()
      .then((res) => {
        if (!active) return;
        setSaved(res);
        setDraft(res);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const setField = (key, value) => setDraft((prev) => ({ ...prev, [key]: value }));

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);

  const valid = useMemo(
    () =>
      Number(draft.dailyImpsLimit) > 0 &&
      Number(draft.dailyNeftLimit) > 0 &&
      Number(draft.otpRequiredAbove) > 0,
    [draft],
  );

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await api.updateSettings(draft);
      setSaved(updated);
      setDraft(updated);
      enqueueSnackbar('Settings saved', { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(err.message || 'Could not save settings. Please try again.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const applyReset = () => {
    setDraft(DEFAULTS);
    setConfirmReset(false);
    enqueueSnackbar('Default settings restored — review and save.', { variant: 'info' });
  };

  const resetDemoData = () => {
    localStorage.removeItem('ausbank.db.v1');
    window.location.reload();
  };

  const inrField = (key, label, helperText) => (
    <TextField
      type="number"
      label={label}
      value={draft[key]}
      onChange={(e) => setField(key, Number(e.target.value))}
      error={!(Number(draft[key]) > 0)}
      helperText={helperText}
      InputProps={{
        startAdornment: <InputAdornment position="start">₹</InputAdornment>,
        inputProps: { min: 0 },
      }}
    />
  );

  return (
    <Box className="aus-fade-in">
      <PageHeader
        title="System Settings"
        subtitle="Platform configuration and transaction limits"
        action={
          <>
            <Button
              variant="outlined"
              color="warning"
              startIcon={<RestartAltIcon />}
              onClick={() => setConfirmReset(true)}
              disabled={loading}
            >
              Reset to defaults
            </Button>
            <Button
              variant="contained"
              startIcon={<SaveIcon />}
              onClick={handleSave}
              disabled={loading || saving || !valid || !dirty}
            >
              Save changes
            </Button>
          </>
        }
      />

      <Grid container spacing={2.5}>
        {dirty && (
          <Grid item xs={12}>
            <Alert
              severity="warning"
              sx={{ borderRadius: 3, position: 'sticky', top: 8, zIndex: 5 }}
            >
              Unsaved changes — review your edits and click “Save changes” to apply them.
            </Alert>
          </Grid>
        )}

        <Grid item xs={12} md={6}>
          <SectionCard title="Transaction limits" subtitle="Daily ceilings and OTP thresholds">
            <Stack spacing={2.5}>
              {inrField('dailyImpsLimit', 'Daily IMPS limit', 'Maximum value transferable via IMPS per day')}
              {inrField('dailyNeftLimit', 'Daily NEFT limit', 'Maximum value transferable via NEFT per day')}
              {inrField('otpRequiredAbove', 'OTP required above', 'OTP required for transactions above this value')}
            </Stack>
          </SectionCard>
        </Grid>

        <Grid item xs={12} md={6}>
          <SectionCard title="Security" subtitle="Authentication and fraud controls" sx={{ height: '100%' }}>
            <Stack spacing={1.5}>
              <FormControlLabel
                control={
                  <Switch
                    checked={Boolean(draft.twoFactorEnabled)}
                    onChange={(e) => setField('twoFactorEnabled', e.target.checked)}
                  />
                }
                label="Enforce two-factor authentication for all users"
              />
              <FormControlLabel
                control={
                  <Switch
                    color="warning"
                    checked={Boolean(draft.maintenanceMode)}
                    onChange={(e) => setField('maintenanceMode', e.target.checked)}
                  />
                }
                label="Maintenance mode — block customer logins"
              />
              <Box sx={{ pt: 1 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="baseline">
                  <Typography variant="body2" fontWeight={600}>
                    Fraud auto-hold score
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {draft.fraudAutoHoldScore}
                  </Typography>
                </Stack>
                <Slider
                  value={Number(draft.fraudAutoHoldScore)}
                  onChange={(_, v) => setField('fraudAutoHoldScore', v)}
                  valueLabelDisplay="auto"
                  min={0}
                  max={100}
                  sx={{ mt: 1 }}
                />
                <Typography variant="caption" color="text.secondary">
                  Auto-hold transactions scoring at or above this risk score.
                </Typography>
              </Box>
            </Stack>
          </SectionCard>
        </Grid>

        <Grid item xs={12} md={6}>
          <SectionCard title="Notifications" subtitle="Alerting channels for administrators">
            <Stack spacing={1.5}>
              <FormControlLabel
                control={
                  <Switch
                    checked={notifications.email}
                    onChange={(e) => setNotifications((p) => ({ ...p, email: e.target.checked }))}
                  />
                }
                label="Email alerts"
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={notifications.sms}
                    onChange={(e) => setNotifications((p) => ({ ...p, sms: e.target.checked }))}
                  />
                }
                label="SMS alerts"
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={notifications.digests}
                    onChange={(e) => setNotifications((p) => ({ ...p, digests: e.target.checked }))}
                  />
                }
                label="Security digests"
              />
            </Stack>
          </SectionCard>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%', borderColor: brand.red, borderWidth: 1, borderStyle: 'solid' }}>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="subtitle1" fontWeight={700} color="error.main">
                Danger zone
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
                Irreversible actions that affect the demo environment. Resetting demo data clears all
                local accounts, transactions and settings stored in this browser and reloads the app.
              </Typography>
              <Button
                variant="contained"
                color="error"
                startIcon={<DeleteForeverIcon />}
                onClick={() => setConfirmDemo(true)}
              >
                Reset demo data
              </Button>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Reset to defaults confirmation */}
      <Dialog open={confirmReset} onClose={() => setConfirmReset(false)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 700 }}>Reset to defaults?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            This restores all limits, security controls and thresholds to their factory defaults. Your
            changes will not be saved until you click “Save changes”.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setConfirmReset(false)}>Cancel</Button>
          <Button variant="contained" color="warning" onClick={applyReset}>
            Reset
          </Button>
        </DialogActions>
      </Dialog>

      {/* Reset demo data confirmation */}
      <Dialog open={confirmDemo} onClose={() => setConfirmDemo(false)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 700 }}>Reset demo data?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            This clears the local mock database and reloads the application. All demo accounts,
            transactions, KYC records and logs will be regenerated from seed data.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setConfirmDemo(false)}>Cancel</Button>
          <Button variant="contained" color="error" onClick={resetDemoData}>
            Reset demo data
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
