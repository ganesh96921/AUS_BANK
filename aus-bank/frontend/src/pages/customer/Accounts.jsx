﻿import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, Card, CardContent, Chip, Divider, Grid, Stack, Typography } from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import PaymentsIcon from '@mui/icons-material/Payments';
import SavingsIcon from '@mui/icons-material/Savings';

import PageHeader from '../../components/PageHeader';
import SectionCard from '../../components/SectionCard';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import AccountNumber from '../../components/AccountNumber';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { brand } from '../../theme';
import { formatINR } from '../../utils/format';

const accountLabel = (type) => (type === 'SAVINGS' ? 'Savings Account' : 'Current Account');

export default function Accounts() {
  const { customerId } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState([]);
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getAccounts(customerId)
      .then((res) => {
        if (!active) return;
        setAccounts(res.accounts);
        setSummary(res.summary);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [customerId]);

  const columns = [
    {
      field: 'accountNumber',
      header: 'Account',
      minWidth: 220,
      render: (row) => (
        <Box>
          <Typography variant="body2" fontWeight={700}>
            {accountLabel(row.type)}
          </Typography>
          <AccountNumber value={row.accountNumber} variant="caption" sx={{ color: 'text.secondary' }} />
        </Box>
      ),
    },
    {
      field: 'type',
      header: 'Type',
      minWidth: 110,
      render: (row) => (row.type === 'SAVINGS' ? 'Savings' : 'Current'),
    },
    { field: 'branch', header: 'Branch', minWidth: 170 },
    { field: 'ifsc', header: 'IFSC', minWidth: 130 },
    {
      field: 'balance',
      header: 'Balance',
      align: 'right',
      minWidth: 140,
      render: (row) => (
        <Typography variant="body2" fontWeight={700}>
          {formatINR(row.balance)}
        </Typography>
      ),
    },
    {
      field: 'status',
      header: 'Status',
      align: 'center',
      render: (row) => <StatusChip status={row.status} />,
    },
  ];

  return (
    <Box className="aus-fade-in">
      <PageHeader
        title="My Accounts"
        subtitle="Savings and Current accounts"
        action={
          <Button variant="contained" startIcon={<SendIcon />} onClick={() => navigate('/app/transfer')}>
            Send Money
          </Button>
        }
      />

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Total Balance"
            value={formatINR(summary?.totalBalance || 0, { decimals: 0 })}
            icon={AccountBalanceWalletIcon}
            accent={brand.blue}
            footer="across all accounts"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Available Balance"
            value={formatINR(summary?.availableBalance || 0, { decimals: 0 })}
            icon={PaymentsIcon}
            accent={brand.gold}
            footer="instantly usable"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Monthly Savings"
            value={formatINR(summary?.monthlySavings || 0, { decimals: 0 })}
            icon={SavingsIcon}
            accent={brand.green}
            footer="this month"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Account Count"
            value={summary?.accountCount ?? 0}
            icon={AccountBalanceIcon}
            accent={brand.navy}
            footer="active accounts"
            loading={loading}
          />
        </Grid>

        {accounts.map((acc, idx) => {
          const primary = idx === 0;
          return (
            <Grid item xs={12} md={6} key={acc.id}>
              <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <Box
                  className={primary ? 'aus-card-gradient' : undefined}
                  sx={{
                    p: 2.5,
                    position: 'relative',
                    overflow: 'hidden',
                    color: primary ? '#fff' : 'text.primary',
                    ...(primary
                      ? {}
                      : { background: `linear-gradient(135deg, ${brand.blueSoft} 0%, #F4F6FB 100%)` }),
                  }}
                >
                  <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography variant="subtitle2" sx={{ color: primary ? 'rgba(255,255,255,0.85)' : 'text.secondary' }}>
                        {accountLabel(acc.type)}
                      </Typography>
                      {primary && <Chip size="small" label="Primary" sx={{ bgcolor: brand.gold, color: brand.ink, fontWeight: 700 }} />}
                    </Stack>
                    <StatusChip status={acc.status} />
                  </Stack>

                  <Typography variant="body2" sx={{ mt: 1, color: primary ? 'rgba(255,255,255,0.72)' : 'text.secondary' }}>
                    {acc.nickname}
                  </Typography>
                  <Box sx={{ mt: 1.5 }}>
                    <AccountNumber
                      value={acc.accountNumber}
                      variant="h6"
                      fontWeight={700}
                      sx={{ letterSpacing: '0.14em', color: 'inherit' }}
                      buttonSx={{ color: 'inherit' }}
                    />
                  </Box>
                </Box>

                <Divider />

                <CardContent sx={{ flex: 1, '&:last-child': { pb: 2.5 } }}>
                  <Typography variant="caption" color="text.secondary">
                    Balance
                  </Typography>
                  <Typography variant="h4" fontWeight={800} sx={{ letterSpacing: '-0.02em' }}>
                    {formatINR(acc.balance)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    Available {formatINR(acc.availableBalance)}
                  </Typography>

                  <Stack direction="row" spacing={3} sx={{ mt: 2 }}>
                    <Box>
                      <Typography variant="caption" color="text.secondary">
                        Branch
                      </Typography>
                      <Typography variant="body2" fontWeight={600}>
                        {acc.branch}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary">
                        IFSC
                      </Typography>
                      <Typography variant="body2" fontWeight={600}>
                        {acc.ifsc}
                      </Typography>
                    </Box>
                  </Stack>

                  <Stack direction="row" spacing={1.5} sx={{ mt: 2.5 }}>
                    <Button variant="outlined" startIcon={<ReceiptLongIcon />} onClick={() => navigate('/app/statements')}>
                      View statement
                    </Button>
                    <Button variant="contained" startIcon={<SendIcon />} onClick={() => navigate('/app/transfer')}>
                      Transfer
                    </Button>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          );
        })}

        <Grid item xs={12}>
          <SectionCard title="All accounts" subtitle="Balances, branches and account status" noPadding>
            <DataTable
              columns={columns}
              rows={accounts}
              loading={loading}
              emptyMessage="No accounts found."
            />
          </SectionCard>
        </Grid>
      </Grid>
    </Box>
  );
}
