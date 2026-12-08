import { createSystem, defaultConfig, defineConfig } from '@chakra-ui/react';
import { colors, fonts } from './tokens';
import { P } from './tokens/palette';

const palette = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, { value: v }]));

const config = defineConfig({
  theme: {
    breakpoints: {
      base: '0px',
      sm: '560px',
      md: '1024px',
      lg: '1460px',
    },
    tokens: {
      colors: { ...colors, palette },
      fonts,
      // design: DR-20261129-layer-order
      zIndex: {
        sticky: { value: 100 },
        surface: { value: 1000 },
        banner: { value: 1100 },
        modal: { value: 1200 },
        overlay: { value: 1200 },
        signIn: { value: 1300 },
        popover: { value: 1400 },
        dropdown: { value: 1400 },
        toast: { value: 1500 },
        tooltip: { value: 1600 },
      },
    },
    semanticTokens: {
      colors: {
        bg: {
          DEFAULT: {
            value: '{colors.background.app.light}',
          },
          canvas: {
            value: '{colors.background.card.light}',
          },
          subtle: {
            value: 'rgba(250, 250, 250, 0.6)',
          },
          muted: {
            value: 'rgba(255, 255, 255, 0.8)',
          },
          hover: {
            value: '#f5f5f5',
          },
          active: {
            value: '#e0e0e0',
          },
          input: {
            value: '#f5f5f5',
          },
          popover: {
            value: '#FFFFFF',
          },
          toolbar: {
            value: '#FFFFFF',
          },
          elevated: {
            value: '#F5F5F5',
          },
        },

        fg: {
          DEFAULT: {
            value: '{colors.text.primary.light}',
          },
          secondary: {
            value: '{colors.text.secondary.light}',
          },
          muted: {
            value: '{colors.text.muted.light}',
          },
          link: {
            value: '{colors.brand.500}',
          },
          success: {
            value: '{colors.status.success.light}',
          },
          error: {
            value: '{colors.status.error.light}',
          },
          // design: DR-20261128-icon-color
          onLight: { value: '{colors.text.primary.light}' },
          onDark: { value: '#FFFFFF' },
          onBrand: { value: '#2E2206' },
          warning: { value: P.amberInk },
          // design: DR-20261129-spinners-amber600
          spinner: { value: P.amber600 },
        },

        border: {
          DEFAULT: {
            value: '{colors.border.primary.light}',
          },
          emphasized: {
            value: '{colors.border.primary.light}',
          },
          muted: {
            value: '{colors.border.secondary.light}',
          },
          hover: {
            value: '{colors.brand.500}',
          },
          focus: {
            value: '{colors.brand.500}',
          },
        },

        brand: {
          DEFAULT: { value: '{colors.brand.500}' },
          hover: {
            value: '{colors.brand.600}',
          },
          subtle: { value: '{colors.brand.400}' },
        },

        // design: DR-20261128-provider-signin-buttons
        provider: {
          google: {
            red: { value: '#EA4335' },
            blue: { value: '#4285F4' },
            yellow: { value: '#FBBC05' },
            green: { value: '#34A853' },
            surface: { value: '#FFFFFF' },
            text: { value: '#1F1F1F' },
            border: { value: '#747775' },
          },
          linkedin: {
            surface: { value: '#0A66C2' },
            text: { value: '#FFFFFF' },
          },
        },

        success: {
          value: '{colors.status.success.light}',
        },
        error: {
          value: '{colors.status.error.light}',
        },
        warning: { value: '{colors.status.warning}' },
        info: { value: '{colors.status.info}' },

        glass: {
          value: '{colors.glass.light}',
        },

        probabilityBg: {
          probable: {
            value: '{colors.probability.probable.light}',
          },
          plausible: {
            value: '{colors.probability.plausible.light}',
          },
          possible: {
            value: '{colors.probability.possible.light}',
          },
        },

        solutionBg: {
          value: '{colors.solution.light}',
        },
      },
    },

    keyframes: {
      spin: {
        from: { transform: 'rotate(0deg)' },
        to: { transform: 'rotate(360deg)' },
      },
      fadeIn: {
        from: { opacity: '0' },
        to: { opacity: '1' },
      },
      fadeInUp: {
        from: { transform: 'translateY(10px)', opacity: '0' },
        to: { transform: 'translateY(0)', opacity: '1' },
      },
      slideUp: {
        from: { transform: 'translateY(10px)', opacity: '0' },
        to: { transform: 'translateY(0)', opacity: '1' },
      },
      toolbarSlideIn: {
        '0%': { opacity: '0', transform: 'translateY(8px) scale(0.92)' },
        '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
      },
      actionBtnPop: {
        '0%': { transform: 'scale(0)', opacity: '0' },
        '70%': { transform: 'scale(1.15)' },
        '100%': { transform: 'scale(1)', opacity: '1' },
      },
      nodeExpand: {
        '0%': { opacity: '0', transform: 'scale(0.95)' },
        '100%': { opacity: '1', transform: 'scale(1)' },
      },
    },
  },

  globalCss: {
    // Chakra v3's SystemStyleObject type has no vendor-prefixed font-smoothing keys.
    '*': ({
      WebkitFontSmoothing: 'antialiased',
      MozOsxFontSmoothing: 'grayscale',
    } as unknown) as import('@chakra-ui/react').SystemStyleObject,
    html: {
      bg: 'bg',
      color: 'fg',
      minHeight: '100vh',
    },
    body: {
      bg: 'bg',
      color: 'fg',
      minHeight: '100vh',
      fontFamily: 'body',
      transition: 'background-color 0.2s, color 0.2s',
    },
  },

});

export const theme = createSystem(defaultConfig, config);
