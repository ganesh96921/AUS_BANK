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
  Tooltip,
  Typography,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import HourglassBottomIcon from '@mui/icons-material/HourglassBottom';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import CancelIcon from '@mui/icons-material/Cancel';
import GppGoodIcon from '@mui/icons-material/GppGood';
import { useSnackbar } from 'notistack';

import PageHeader from '../../components/PageHeader';
import SectionCard from '../../components/SectionCard';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatDate } from '../../utils/format';

const TABS = [
  { value: 'ALL', label: 'All' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'VERIFIED', label: 'Verified' },
  { value: 'REJECTED', label: 'Rejected' },
];

const AML_WATCHLIST = [
  { id: 'AML-01', customerName: 'Mohammed Farhan', reason: 'Structuring — repeated sub-threshold deposits', risk: 'HIGH', since: '2026-11-18' },
  { id: 'AML-02', customerName: 'Sneha Kulkarni', reason: 'Rapid in-and-out movement of funds', risk: 'MEDIUM', since: '2026-11-27' },
  { id: 'AML-03', customerName: 'David Fernandes', reason: 'Counter-party in a high-risk jurisdiction', risk: 'HIGH', since: '2026-10-30' },
  { id: 'AML-04', customerName: 'Ananya Iyer', reason: 'Unusual cash activity pattern', risk: 'LOW', since: '2026-12-01' },
];

const RISK_COLOR = { HIGH: 'error', MEDIUM: 'warning', LOW: 'default' };

const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

const maskDocNumber = (docType, docNumber) => {
  const value = String(docNumber || '');
  if (!value) return '—';
  if (!/aadhaar/i.test(docType)) return value;
  const digits = value.replace(/\s+/g, '');
  if (digits.length < 4) return value;
  return `XXXX XXXX ${digits.slice(-4)}`;
};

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

export default function KycAml() {
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState([]);
  const [tab, setTab] = useState('ALL');
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getAdminKyc()
      .then((res) => active && setRecords(res))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const counts = useMemo(() => {
    const base = { PENDING: 0, VERIFIED: 0, REJECTED: 0 };
    records.forEach((r) => {
      base[r.status] = (base[r.status] || 0) + 1;
    });
    return base;
  }, [records]);

  const total = records.length;
  const complianceRate = total ? Math.round((counts.VERIFIED / total) * 100) : 0;

  const filtered = useMemo(
    () => (tab === 'ALL' ? records : records.filter((r) => r.status === tab)),
    [records, tab],
  );

  const handleExport = () => {
    const header = ['Customer', 'Doc type', 'Document no', 'Status', 'Uploaded', 'Verified by', 'Remarks'];
    const lines = [header.join(',')];
    filtered.forEach((r) => {
      lines.push(
        [
          r.customerName,
          r.docType,
          maskDocNumber(r.docType, r.docNumber),
          r.status,
          formatDate(r.uploadedAt),
          r.verifiedBy || '',
          r.remarks || '',
        ]
          .map(escapeCsv)
          .join(','),
      );
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'kyc-aml-records.csv';
    link.click();
    URL.revokeObjectURL(url);
    enqueueSnackbar('KYC records exported', { variant: 'success' });
  };

  const flagAml = () => {
    enqueueSnackbar(`${selected.customerName} flagged for AML review`, { variant: 'warning' });
    setSelected(null);
  };

  const columns = [
    {
      field: 'customerName',
      header: 'Customer',
      minWidth: 170,
      render: (row) => (
        <Typography variant="body2" fontWeight={600}>
          {row.customerName}
        </Typography>
      ),
    },
    { field: 'docType', header: 'Doc type', minWidth: 140 },
    {
      field: 'docNumber',
      header: 'Document no',
      minWidth: 160,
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
    {
      field: 'uploadedAt',
      header: 'Uploaded',
      minWidth: 120,
      render: (row) => formatDate(row.uploadedAt),
    },
    {
      field: 'verifiedBy',
      header: 'Verified by',
      minWidth: 130,
      render: (row) => row.verifiedBy || '—',
    },
    {
      field: 'remarks',
      header: 'Remarks',
      minWidth: 220,
      render: (row) => (
        <Tooltip title={row.remarks || ''}>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
          >
            {row.remarks || '—'}
          </Typography>
        </Tooltip>
      ),
    },
    {
      field: 'actions',
      header: 'Actions',
      align: 'right',
      minWidth: 100,
      render: (row) => (
        <Button size="small" onClick={() => setSelected(row)}>
          Review
        </Button>
      ),
    },
  ];

  const amlColumns = [
    {
      field: 'customerName',
      header: 'Customer',
      minWidth: 180,
      render: (row) => (
        <Typography variant="body2" fontWeight={600}>
          {row.customerName}
        </Typography>
      ),
    },
    { field: 'reason', header: 'Reason', minWidth: 280 },
    {
      field: 'risk',
      header: 'Risk',
      align: 'center',
      width: 110,
      render: (row) => (
        <Chip
          size="small"
          label={row.risk}
          color={RISK_COLOR[row.risk] || 'default'}
          variant={row.risk === 'LOW' ? 'outlined' : 'filled'}
          sx={
            row.risk === 'LOW'
              ? {}
              : {
                  bgcolor: (t) => `${t.palette[RISK_COLOR[row.risk]].main}1A`,
                  color: (t) => t.palette[RISK_COLOR[row.risk]].dark,
                }
          }
        />
      ),
    },
    {
      field: 'since',
      header: 'Since',
      minWidth: 120,
      render: (row) => formatDate(row.since),
    },
  ];

  return (
    <Box className="aus-fade-in">
      <PageHeader
        title="KYC / AML Management"
        subtitle="Identity verification and anti-money-laundering oversight"
        action={
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            onClick={handleExport}
            disabled={loading || filtered.length === 0}
          >
            Export
          </Button>
        }
      />

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Pending"
            value={counts.PENDING}
            icon={HourglassBottomIcon}
            accent={brand.gold}
            footer="awaiting officer review"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Verified"
            value={counts.VERIFIED}
            icon={VerifiedUserIcon}
            accent={brand.green}
            footer="identity confirmed"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Rejected"
            value={counts.REJECTED}
            icon={CancelIcon}
            accent={brand.red}
            footer="need re-submission"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Compliance rate"
            value={`${complianceRate}%`}
            icon={GppGoodIcon}
            accent={brand.green}
            footer="verified of total"
            loading={loading}
          />
        </Grid>

        <Grid item xs={12}>
          <SectionCard
            title="Verification queue"
            subtitle={`${filtered.length} record${filtered.length === 1 ? '' : 's'}`}
            noPadding
            action={
              <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ minHeight: 40 }}>
                {TABS.map((t) => (
                  <Tab
                    key={t.value}
                    label={t.label}
                    value={t.value}
                    sx={{ minHeight: 40, minWidth: 'auto', px: 1.5 }}
                  />
                ))}
              </Tabs>
            }
          >
            <DataTable
              columns={columns}
              rows={filtered}
              loading={loading}
              emptyMessage="No KYC records match this filter."
            />
          </SectionCard>
        </Grid>

        <Grid item xs={12}>
          <SectionCard
            title="AML watchlist"
            subtitle="Accounts under active anti-money-laundering screening"
            noPadding
          >
            <DataTable columns={amlColumns} rows={AML_WATCHLIST} pageable={false} />
          </SectionCard>
        </Grid>
      </Grid>

      <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 700 }}>KYC review</DialogTitle>
        <DialogContent>
          {selected && (
            <Stack spacing={1.75} sx={{ mt: 1 }}>
              <DetailRow label="Customer" value={selected.customerName} />
              <DetailRow label="Customer ID" value={selected.customerId} />
              <DetailRow label="Document type" value={selected.docType} />
              <DetailRow label="Document no" value={maskDocNumber(selected.docType, selected.docNumber)} />
              <DetailRow label="File" value={selected.fileName || '—'} />
              <DetailRow label="Status" value={selected.status} />
              <DetailRow label="Uploaded" value={formatDate(selected.uploadedAt)} />
              <DetailRow label="Verified by" value={selected.verifiedBy || '—'} />
              <DetailRow label="Remarks" value={selected.remarks || '—'} />
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setSelected(null)}>Close</Button>
          <Button variant="contained" color="warning" onClick={flagAml}>
            Flag for AML review
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
