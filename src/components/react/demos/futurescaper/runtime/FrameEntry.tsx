// The root of the Futurescaper demo document. It mirrors the product's own root (main.tsx and
// App.tsx): the same providers in the same order, around the product's map page component.
// Given a scenario and no saved map, the product starts its own build; runtime/api.ts answers it.
import { ChakraProvider } from '@chakra-ui/react';
import '@xyflow/react/dist/style.css';
import { theme } from '../vendor/src/theme';
import { AuthProvider } from '../vendor/src/context/AuthContext';
import { ReportSessionProvider } from '../vendor/src/context/ReportSession';
import { ToastProvider } from '../vendor/src/components/ui/Toast';
import { FuturescapeMap } from '../vendor/src/components/FuturescapeMap';
import productCss from '../vendor/src/index.css?raw';
import { scenario } from './recording';
import { installApi, onBuildDone } from './api';

installApi();
// The build leaves the window on the last cards it added. Press the product's own "fit view"
// control once it ends, so the visitor sees the whole map they just watched being made.
onBuildDone(() => document.querySelector<HTMLButtonElement>('.react-flow__controls-fitview')?.click());

// The product's stylesheet, as shipped, minus the three rules that load fonts: its Google Fonts
// import (the site hosts JetBrains Mono itself) and two faces nothing on the map page uses.
const styles = productCss
  .replace(/@import url\([^)]*\);?/g, '')
  .replace(/@font-face\s*\{[^}]*\}/g, '');

export default function FrameEntry() {
  return (
    <>
      <style>{styles}</style>
      <ChakraProvider value={theme}>
        <AuthProvider>
          <ReportSessionProvider>
            <ToastProvider>
              <FuturescapeMap
                input={scenario.input as never}
                generationConfig={scenario.generationConfig as never}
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
