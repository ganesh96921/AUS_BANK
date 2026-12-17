import { createTheme } from '@mui/material/styles';

// AUS BANK design tokens — a premium, enterprise banking palette.
export const brand = {
  navy: '#0B2A4A', // primary brand surface
  navyDeep: '#071E36',
  blue: '#1E6FE8', // interactive accent
  blueSoft: '#E8F1FE',
  gold: '#F5A623', // premium accent
  green: '#0E9F6E', // credit / success
  red: '#E5484D', // debit / danger
  slate: '#5B6B7F',
  ink: '#0F1B2D',
  canvas: '#F4F6FB', // app background
  border: '#E4E9F2',
};

const fontStack = [
  '"Plus Jakarta Sans"',
  'Inter',
  '-apple-system',
  'BlinkMacSystemFont',
  '"Segoe UI"',
  'Roboto',
  'sans-serif',
].join(',');

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: brand.navy, light: '#17406B', dark: brand.navyDeep, contrastText: '#FFFFFF' },
    secondary: { main: brand.blue, light: '#5B9BF7', dark: '#1554B8', contrastText: '#FFFFFF' },
    success: { main: brand.green, light: '#3FC394', dark: '#0A7D56' },
    error: { main: brand.red, light: '#F27276', dark: '#B53439' },
    warning: { main: brand.gold, light: '#FFC158', dark: '#C57F12' },
    info: { main: '#2E90FA' },
    background: { default: brand.canvas, paper: '#FFFFFF' },
    text: { primary: brand.ink, secondary: brand.slate, disabled: '#9AA7B8' },
    divider: brand.border,
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: fontStack,
    h1: { fontWeight: 800, letterSpacing: '-0.02em' },
    h2: { fontWeight: 800, letterSpacing: '-0.02em' },
    h3: { fontWeight: 750, letterSpacing: '-0.015em' },
    h4: { fontWeight: 750, letterSpacing: '-0.01em' },
    h5: { fontWeight: 700 },
    h6: { fontWeight: 700 },
    subtitle1: { fontWeight: 600 },
    subtitle2: { fontWeight: 600, color: brand.slate },
    button: { fontWeight: 600, textTransform: 'none', letterSpacing: 0 },
    overline: { fontWeight: 700, letterSpacing: '0.08em' },
    body2: { color: brand.slate },
  },
  shadows: [
    'none',
    '0 1px 2px rgba(16,24,40,0.05)',
    '0 2px 6px rgba(16,24,40,0.06)',
    '0 4px 12px rgba(16,24,40,0.08)',
    '0 8px 20px rgba(16,24,40,0.08)',
    '0 12px 28px rgba(16,24,40,0.10)',
    '0 16px 36px rgba(16,24,40,0.12)',
    '0 20px 44px rgba(16,24,40,0.14)',
    '0 24px 52px rgba(16,24,40,0.16)',
    ...Array(16).fill('0 24px 52px rgba(16,24,40,0.16)'),
  ],
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        '*::-webkit-scrollbar': { width: 8, height: 8 },
        '*::-webkit-scrollbar-thumb': { background: '#C7D0DE', borderRadius: 8 },
        '*::-webkit-scrollbar-track': { background: 'transparent' },
        body: { backgroundColor: brand.canvas },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 10, paddingInline: 18, paddingBlock: 9 },
        containedPrimary: {
          background: `linear-gradient(135deg, ${brand.navy} 0%, #17406B 100%)`,
        },
        containedSecondary: {
          background: `linear-gradient(135deg, ${brand.blue} 0%, #1554B8 100%)`,
        },
      },
    },
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
    MuiCard: {
      styleOverrides: {
        root: { borderRadius: 16, border: `1px solid ${brand.border}`, boxShadow: '0 2px 6px rgba(16,24,40,0.06)' },
      },
    },
    MuiTextField: { defaultProps: { size: 'small', fullWidth: true } },
    MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 10, backgroundColor: '#FFFFFF' } } },
    MuiChip: { styleOverrides: { root: { fontWeight: 600, borderRadius: 8 } } },
    MuiTableCell: {
      styleOverrides: {
        head: { fontWeight: 700, color: brand.slate, backgroundColor: '#F7F9FC', whiteSpace: 'nowrap' },
        root: { borderBottom: `1px solid ${brand.border}` },
      },
    },
    MuiListItemButton: { styleOverrides: { root: { borderRadius: 10 } } },
    MuiTooltip: { defaultProps: { arrow: true } },
  },
});

export default theme;
