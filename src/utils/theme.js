export const COLORS = {
  primary: '#6D1F2F',
  primaryLight: '#8E3446',
  primaryDark: '#3E0F1A',
  accent: '#C0392B',
  background: '#FBF6EE',
  surface: '#FFFFFF',
  surfaceAlt: '#F3EBDD',
  text: '#2A1A1D',
  textSecondary: '#6E5E5F',
  textTertiary: '#A8999A',
  border: '#E9DFD0',
  gold: '#C9A227',
  white: '#FFFFFF',
  success: '#3B8A4F',
};

export const FONTS = { regular: 400, medium: 500, semibold: 600, bold: 700 };
export const SPACING = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const RADIUS = { sm: 6, md: 10, lg: 14, xl: 20, full: 999 };

export const SHADOW = {
  shadowColor: '#3E0F1A',
  shadowOpacity: 0.08,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
};

export const CATEGORY_STYLE = {
  messe: { icon: 'flame', color: '#B23A48', bg: '#FBE9EB', label: 'Messe' },
  psaumes: { icon: 'book', color: '#3E7C59', bg: '#E7F3EB', label: 'Psaumes' },
  cantiques: { icon: 'heart', color: '#6C4AB6', bg: '#EEE9FA', label: 'Cantiques' },
  noel: { icon: 'star', color: '#B8901F', bg: '#FBF3D9', label: 'Noël' },
  marie: { icon: 'flower', color: '#3B7DD8', bg: '#E4EEFB', label: 'Marie' },
  autre: { icon: 'musical-note', color: '#7A6A5E', bg: '#F1EBE4', label: 'Autre' },
};

export const CATEGORIES = [
  { id: 'all', label: 'Tout', icon: 'musical-notes' },
  { id: 'messe', label: 'Messe', icon: 'flame' },
  { id: 'psaumes', label: 'Psaumes', icon: 'book' },
  { id: 'cantiques', label: 'Cantiques', icon: 'heart' },
  { id: 'noel', label: 'Noël', icon: 'star' },
  { id: 'marie', label: 'Marie', icon: 'flower' },
  { id: 'autre', label: 'Autre', icon: 'ellipsis-horizontal' },
];
