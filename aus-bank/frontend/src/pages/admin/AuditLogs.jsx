import { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, Chip, Grid, MenuItem, Stack, TextField, Typography } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import ListAltIcon from '@mui/icons-material/ListAlt';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import PeopleAltIcon from '@mui/icons-material/PeopleAlt';
import { useSnackbar } from 'notistack';
import dayjs from 'dayjs';

import PageHeader from '../../components/PageHeader';
import SectionCard from '../../components/SectionCard';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatDateTime } from '../../utils/format';

const SEVERITIES = ['ALL', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const ROLES = ['ALL', 'CUSTOMER', 'EMPLOYEE', 'ADMIN', 'SYSTEM'];
const SEVERITY_COLOR = { CRITICAL: 'error', HIGH: 'error', MEDIUM: 'warning', LOW: 'default' };

const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

export default function AuditLogs() {
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState('ALL');
  const [role, setRole] = useState('ALL');
  const [date, setDate] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getAuditLogs()
      .then((res) => active && setRows(res))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(
    () => ({
      total: rows.length,
      high: rows.filter((r) => r.severity === 'HIGH').length,
      critical: rows.filter((r) => r.severity === 'CRITICAL').length,
      actors: new Set(rows.map((r) => r.actor)).size,
    }),
    [rows],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const matchesQuery =
        !q ||
        r.actor.toLowerCase().includes(q) ||
        r.action.toLowerCase().includes(q) ||
        r.target.toLowerCase().includes(q);
      const matchesSeverity = severity === 'ALL' || r.severity === severity;
      const matchesRole = role === 'ALL' || r.role === role;
      const matchesDate = !date || dayjs(r.timestamp).format('YYYY-MM-DD') === date;
      return matchesQuery && matchesSeverity && matchesRole && matchesDate;
    });
  }, [rows, search, severity, role, date]);

  const handleExport = () => {
    const header = ['Timestamp', 'Actor', 'Role', 'Action', 'Target', 'IP', 'Severity'];
    const lines = [header.join(',')];
    filtered.forEach((r) => {
      lines.push(
        [
          formatDateTime(r.timestamp),
          r.actor,
          r.role,
          r.action,
          r.target,
          r.ip,
          r.severity,
        ]
          .map(escapeCsv)
          .join(','),
      );
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'audit-logs.csv';
    link.click();
    URL.revokeObjectURL(url);
    enqueueSnackbar('Audit logs exported', { variant: 'success' });
  };

  const columns = [
    {
      field: 'timestamp',
      header: 'Timestamp',
      minWidth: 170,
      render: (row) => <Typography variant="body2">{formatDateTime(row.timestamp)}</Typography>,
    },
    {
      field: 'actor',
      header: 'Actor',
      minWidth: 190,
      render: (row) => (
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography variant="body2" fontWeight={600}>
            {row.actor}
          </Typography>
          <Chip size="small" label={row.role} variant="outlined" />
        </Stack>
      ),
    },
    {
      field: 'action',
      header: 'Action',
      minWidth: 180,
      render: (row) => (
        <Chip size="small" label={row.action} variant="outlined" sx={{ fontFamily: 'monospace' }} />
      ),
    },
    {
      field: 'target',
      header: 'Target',
      minWidth: 240,
      render: (row) => (
        <Typography variant="body2" color="text.secondary">
          {row.target}
        </Typography>
      ),
    },
    {
      field: 'ip',
      header: 'IP',
      minWidth: 130,
      render: (row) => (
        <Typography variant="body2" sx={{ fontFamily: 'monospace', fontSize: 12 }}>
          {row.ip}
        </Typography>
      ),
    },
    {
      field: 'severity',
      header: 'Severity',
      align: 'center',
      render: (row) => {
        const color = SEVERITY_COLOR[row.severity] || 'default';
        return (
          <Chip
            size="small"
            label={row.severity}
            color={color}
            variant={color === 'default' ? 'outlined' : 'filled'}
            sx={
              color === 'default'
                ? {}
                : {
                    bgcolor: (t) => `${t.palette[color].main}1A`,
                    color: (t) => t.palette[color].dark,
                  }
            }
          />
        );
      },
    },
  ];

  return (
    <Box className="aus-fade-in">
      <PageHeader
        title="Audit Logs"
        subtitle="Immutable trail of system and user activity"
        action={
          <Button startIcon={<DownloadIcon />} variant="outlined" onClick={handleExport} disabled={loading || filtered.length === 0}>
            Export logs
          </Button>
        }
      />

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Total events"
            value={stats.total}
            icon={ListAltIcon}
            accent={brand.blue}
            footer="in the audit trail"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="High severity"
            value={stats.high}
            icon={WarningAmberIcon}
            accent={brand.gold}
            footer="require attention"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Critical"
            value={stats.critical}
            icon={ErrorOutlineIcon}
            accent={brand.red}
            footer="immediate review"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Unique actors"
            value={stats.actors}
            icon={PeopleAltIcon}
            accent={brand.green}
            footer="users and services"
            loading={loading}
          />
        </Grid>

        <Grid item xs={12}>
          <SectionCard title="Filters" subtitle="Narrow the activity trail" sx={{ height: 'auto' }}>
            <Grid container spacing={2}>
              <Grid item xs={12} md={3}>
                <TextField
                  label="Search"
                  placeholder="Search actor, action or target"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </Grid>
              <Grid item xs={6} md={3}>
                <TextField select label="Severity" value={severity} onChange={(e) => setSeverity(e.target.value)}>
                  {SEVERITIES.map((s) => (
                    <MenuItem key={s} value={s}>
                      {s === 'ALL' ? 'All severities' : s}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={6} md={3}>
                <TextField select label="Role" value={role} onChange={(e) => setRole(e.target.value)}>
                  {ROLES.map((r) => (
                    <MenuItem key={r} value={r}>
                      {r === 'ALL' ? 'All roles' : r}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} md={3}>
                <TextField
                  type="date"
                  label="Date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
            </Grid>
          </SectionCard>
        </Grid>

        <Grid item xs={12}>
          <Alert severity="info" sx={{ borderRadius: 3 }}>
            Audit logs are retained for 7 years and cannot be modified or deleted.
          </Alert>
        </Grid>

        <Grid item xs={12}>
          <SectionCard
            title="Activity trail"
            subtitle={`${filtered.length} event${filtered.length === 1 ? '' : 's'}`}
            noPadding
          >
            <DataTable
              columns={columns}
              rows={filtered}
              loading={loading}
              emptyMessage="No audit events match the selected filters."
              maxHeight={600}
            />
          </SectionCard>
        </Grid>
      </Grid>
    </Box>
  );
}
