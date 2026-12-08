// The root of the Futurescaper demo document. It mirrors the product's own root (main.tsx and
// App.tsx): the same providers in the same order, around the product's map page component.
import { useMemo } from 'react';
import { ChakraProvider } from '@chakra-ui/react';
import '@xyflow/react/dist/style.css';
import { theme } from '../vendor/src/theme';
import { AuthProvider } from '../vendor/src/context/AuthContext';
import { ReportSessionProvider } from '../vendor/src/context/ReportSession';
import { ToastProvider } from '../vendor/src/components/ui/Toast';
import { FuturescapeMap } from '../vendor/src/components/FuturescapeMap';
import productCss from '../vendor/src/index.css?raw';
import build from '../../../../../data/demos/futurescaper-agents-build.json';
import { installApi } from './api';

installApi();

// The product's stylesheet, as shipped, minus the three rules that load fonts: its Google Fonts
// import (the site hosts JetBrains Mono itself) and two faces nothing on the map page uses.
const styles = productCss
  .replace(/@import url\([^)]*\);?/g, '')
  .replace(/@font-face\s*\{[^}]*\}/g, '');

export default function FrameEntry() {
  const map = useMemo(() => ({ input: build.input, consequences: build.consequences }), []);
  return (
    <>
      <style>{styles}</style>
      <ChakraProvider value={theme}>
        <AuthProvider>
          <ReportSessionProvider>
            <ToastProvider>
              <FuturescapeMap
                input={map.input as never}
                importedData={map as never}
                generationConfig={build.generationConfig as never}
                hideSaveToCloud
                onBack={() => {}}
              />
            </ToastProvider>
          </ReportSessionProvider>
        </AuthProvider>
      </ChakraProvider>
    </>
  );
}
