import { useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import { maskAccount } from '../utils/format';

/**
 * Renders an account number hidden by default (e.g. "•••••••••4521") with an eye
 * toggle that reveals the full number on demand. Used across the customer and
 * employee portals so a holder can read their own account number when they need
 * it (for example, to make a transfer) without it being shown by default.
 *
 * Any extra props are forwarded to the underlying {@link Typography} (variant,
 * fontWeight, sx, color, ...).
 */
export default function AccountNumber({ value, prefix = '', buttonSx, ...typographyProps }) {
  const [visible, setVisible] = useState(false);
  const text = String(value ?? '');

  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, verticalAlign: 'middle' }}>
      <Typography component="span" {...typographyProps}>
        {prefix}
        {visible ? text : maskAccount(text)}
      </Typography>
      <IconButton
        size="small"
        disableRipple
        onClick={(event) => {
          event.stopPropagation();
          event.preventDefault();
          setVisible((prev) => !prev);
        }}
        aria-label={visible ? 'Hide account number' : 'Show account number'}
        title={visible ? 'Hide account number' : 'Show account number'}
        sx={{ p: 0.25, color: 'inherit', ...buttonSx }}
      >
        {visible ? <VisibilityOffIcon sx={{ fontSize: 16 }} /> : <VisibilityIcon sx={{ fontSize: 16 }} />}
      </IconButton>
    </Box>
  );
}
