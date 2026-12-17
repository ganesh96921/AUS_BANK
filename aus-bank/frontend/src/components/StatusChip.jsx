import { Box, Chip } from '@mui/material';

const MAP = {
  // transactions / general
  SUCCESS: { label: 'Success', color: 'success' },
  COMPLETED: { label: 'Completed', color: 'success' },
  VERIFIED: { label: 'Verified', color: 'success' },
  APPROVED: { label: 'Approved', color: 'success' },
  DISBURSED: { label: 'Disbursed', color: 'success' },
  ACTIVE: { label: 'Active', color: 'success' },
  CLEARED: { label: 'Cleared', color: 'success' },
  // pending / in-flight
  PENDING: { label: 'Pending', color: 'warning' },
  PENDING_APPROVAL: { label: 'Pending approval', color: 'warning' },
  APPLIED: { label: 'Applied', color: 'info' },
  UNDER_REVIEW: { label: 'Under review', color: 'warning' },
  REVIEWING: { label: 'Reviewing', color: 'warning' },
  OPEN: { label: 'Open', color: 'error' },
  PROCESSING: { label: 'Processing', color: 'info' },
  // negative
  REJECTED: { label: 'Rejected', color: 'error' },
  FAILED: { label: 'Failed', color: 'error' },
  SUSPENDED: { label: 'Suspended', color: 'error' },
  BLOCKED: { label: 'Blocked', color: 'error' },
  FROZEN: { label: 'Frozen', color: 'error' },
  CLOSED: { label: 'Closed', color: 'default' },
  INACTIVE: { label: 'Inactive', color: 'default' },
};

/** Colour-coded status pill used across every table and card. */
export default function StatusChip({ status, size = 'small', sx }) {
  const entry = MAP[status] || { label: status, color: 'default' };
  return (
    <Box sx={sx}>
      <Chip
        size={size}
        label={entry.label}
        color={entry.color}
        variant={entry.color === 'default' ? 'outlined' : 'filled'}
        sx={
          entry.color === 'default'
            ? {}
            : { bgcolor: (t) => `${t.palette[entry.color].main}1A`, color: (t) => t.palette[entry.color].dark }
        }
      />
    </Box>
  );
}
