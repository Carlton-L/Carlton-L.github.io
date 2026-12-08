// design: DR-20261128-colors-from-theme

/** Named chrome colors. Read `P` in JS, canvas and SVG, or use the Chakra token `palette.<name>`. */
export const P = {
  ink: '#15140F',
  inkSecondary: '#5C5849',
  inkMuted: '#6F6B5F',
  inkFaint: '#9A9585',
  white: '#FFFFFF',

  paper: '#F4F1EA',
  paperCard: '#FBFAF7',
  paperDeep: '#F1ECE0',
  paperEdge: '#E0DBCF',
  paperEdgeStrong: '#D8D3C6',

  // design: DR-20261128-map-encoding
  ideaCard: '#151419',
  ideaCardMid: '#222226',
  ideaCardTop: '#3A3A42',

  amber500: '#E8A317',
  amber600: '#C9870C',
  amberInk: '#6B5410',
  onAmber: '#3B2A06',
  amberTint: '#FBF1DC',
  amberLine: '#F0DBA8',

  violet: '#7C5CFC',
  // design: DR-20261128-alert-color
  alert: '#B42318',
  teal: '#0D9488',
  blue: '#2563EB',
  link: '#0B5BA6',
  green: '#16A34A',
  red: '#DC2626',
} as const;

export type PaletteName = keyof typeof P;
