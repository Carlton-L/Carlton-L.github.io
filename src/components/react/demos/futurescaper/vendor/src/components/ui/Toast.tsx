import {
  useCallback, useEffect, useMemo, useRef, useState, type ReactNode,
} from 'react';
import { Box, Text } from '@chakra-ui/react';
import { ChakraButton } from './chakra-elements';
import { ToastContext, TOAST_DEFAULT_MS, type ToastApi } from './toastContext';

/** Provides `useToast()`. Shows one message at a time; a new message replaces the current one. Above the routes, a message stays across navigation. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seqRef = useRef(0);

  const clearTimer = () => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
  };

  const dismiss = useCallback(() => {
    clearTimer();
    setToast(null);
  }, []);

  const show = useCallback((message: string, opts?: { durationMs?: number }) => {
    clearTimer();
    const id = ++seqRef.current;
    setToast({ id, message });
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setToast((cur) => (cur && cur.id === id ? null : cur));
    }, opts?.durationMs ?? TOAST_DEFAULT_MS);
  }, []);

  useEffect(() => clearTimer, []);

  const api = useMemo<ToastApi>(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast && (
        <Box
          role="status" aria-live="polite" data-testid="toast"
          position="fixed" bottom="20px" left="50%" transform="translateX(-50%)"
          zIndex="toast" w="calc(100% - 32px)" maxW="440px"
          bg="fg" color="bg.canvas" rounded="10px" boxShadow="xl"
          display="flex" alignItems="flex-start" gap={3} pl={4} pr={2.5} py={2.5}
        >
          <Text flex={1} minW={0} fontSize="13px" lineHeight={1.5} fontFamily="body" overflowWrap="anywhere">
            {toast.message}
          </Text>
          <ChakraButton
            type="button" onClick={dismiss} aria-label="Dismiss"
            bg="transparent" color="inherit" opacity={0.7} _hover={{ opacity: 1 }}
            cursor="pointer" fontSize="18px" lineHeight={1} px={1}
          >
            {'×'}
          </ChakraButton>
        </Box>
      )}
    </ToastContext.Provider>
  );
}
