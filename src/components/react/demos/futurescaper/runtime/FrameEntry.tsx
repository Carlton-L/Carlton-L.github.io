// The root of the Futurescaper demo document. It mirrors the product's own root (main.tsx and
// App.tsx): the same providers in the same order, around the product's map page component.
// Given a scenario and no saved map, the product starts its own build; runtime/api.ts answers it.
//
// Opened by itself, the build starts at once. Inside the case study (`?start=wait`) the page stays
// empty until the case study sends `{ fs: 'play' }`, so the visitor is watching when it starts.
import { useEffect, useState } from 'react';
import { ChakraProvider } from '@chakra-ui/react';
import '@xyflow/react/dist/style.css';
import { theme } from '../vendor/src/theme';
import { AuthProvider } from '../vendor/src/context/AuthContext';
import { ReportSessionProvider } from '../vendor/src/context/ReportSession';
import { ToastProvider } from '../vendor/src/components/ui/Toast';
import { FuturescapeMap } from '../vendor/src/components/FuturescapeMap';
import productCss from '../vendor/src/index.css?raw';
import { finished, scenario } from './recording';
import { installApi, onBuildDone } from './api';

installApi();

// The report card starts as its pill, so the map has the corner. The product reads this key when
// the map mounts, and writes it when the visitor opens or closes the card.
try {
  sessionStorage.setItem('fs:reportCardCollapsed', '1');
} catch {
  // sessionStorage throws when storage is blocked; the card then starts open.
}

// The product's "fit view" control. Pressed once when the map is whole, so the window shows all of it.
const fitView = () => document.querySelector<HTMLButtonElement>('.react-flow__controls-fitview')?.click();
onBuildDone(fitView);

// The product's stylesheet, as shipped, minus the three rules that load fonts: its Google Fonts
// import (the site hosts JetBrains Mono itself) and two faces nothing on the map page uses.
const styles = productCss
  .replace(/@import url\([^)]*\);?/g, '')
  .replace(/@font-face\s*\{[^}]*\}/g, '');

const tell = (message: Record<string, string>) => {
  if (window.parent !== window) {
    window.parent.postMessage(message, window.location.origin);
  }
};

export default function FrameEntry() {
  const [started, setStarted] = useState(() => new URLSearchParams(window.location.search).get('start') !== 'wait');
  // Less motion: skip the build and show the recorded map whole.
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    const listen = (message: MessageEvent) => {
      if (message.origin === window.location.origin && message.data?.fs === 'play') {
        setStarted(true);
      }
    };
    window.addEventListener('message', listen);
    tell({ fs: 'ready' });
    return () => window.removeEventListener('message', listen);
  }, []);

  useEffect(() => {
    if (!started || !still) {
      return undefined;
    }
    const timer = setTimeout(fitView, 900);
    return () => clearTimeout(timer);
  }, [started, still]);

  return (
    <>
      <style>{styles}</style>
      <ChakraProvider value={theme}>
        <AuthProvider>
          <ReportSessionProvider>
            <ToastProvider>
              {started && (
                <FuturescapeMap
                  input={scenario.input as never}
                  importedData={still ? (finished as never) : undefined}
                  generationConfig={scenario.generationConfig as never}
                  hideSaveToCloud
                  onBack={() => {}}
                />
              )}
            </ToastProvider>
          </ReportSessionProvider>
        </AuthProvider>
      </ChakraProvider>
    </>
  );
}
