import { defineTokens } from '@chakra-ui/react';
import { P } from './tokens/palette';

const uiStack = `"Helvetica Neue", Helvetica, Arial, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
const monoFallback = `SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace`;

export const fonts = defineTokens.fonts({
  heading: {
    value: uiStack,
  },
  body: {
    value: uiStack,
  },
  mono: {
    value: `"JetBrains Mono", ${monoFallback}`,
  },
  headingCompact: {
    value: uiStack,
  },
  sans: {
    value: uiStack,
  },
});

export const colors = defineTokens.colors({
  brand: {
    50: { value: '#FBF3E1' },
    100: { value: '#F6E3B8' },
    200: { value: '#EFCE83' },
    300: { value: '#ECBB55' },
    400: { value: '#EAAC32' },
    500: { value: P.amber500 },
    600: { value: P.amber600 },
    700: { value: '#9F6A08' },
    800: { value: '#7B5206' },
    900: { value: '#5A3B04' },
  },

  background: {
    app: {
      light: { value: P.paper },
    },
    card: {
      light: { value: P.paperCard },
    },
  },

  text: {
    primary: {
      light: { value: P.ink },
    },
    secondary: {
      light: { value: P.inkSecondary },
    },
    muted: {
      light: { value: P.inkMuted },
    },
  },

  border: {
    primary: {
      light: { value: '#D2CABA' },
    },
    secondary: {
      light: { value: '#E6E1D6' },
    },
  },

  status: {
    success: {
      light: { value: '#3DB462' },
    },
    error: {
      light: { value: '#FF4D53' },
    },
    warning: { value: '#F2CD5D' },
    info: { value: '#46ACC8' },
  },

  glass: {
    light: { value: 'rgba(255, 255, 255, 0.8)' },
  },

  probability: {
    probable: {
      light: { value: '#DFF5EF' },
    },
    plausible: {
      light: { value: '#EDDFFF' },
    },
    possible: {
      light: { value: '#FFF0D9' },
    },
  },

  solution: {
    light: { value: '#FFF7E6' },
  },
});
