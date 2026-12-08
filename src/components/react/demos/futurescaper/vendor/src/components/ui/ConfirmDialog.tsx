import { useEffect, useRef } from 'react';
import { Box, Flex, Text } from '@chakra-ui/react';
import { ChakraButton } from './chakra-elements';
import { Modal } from './Modal';

export interface ConfirmDialogProps {
  title: string;
  /** Body lines; `danger` lines use the error style. */
  body: Array<{ text: string; danger?: boolean }>;
  primary: { label: string; onClick: () => void; danger?: boolean; disabled?: boolean };
  secondary?: { label: string; onClick: () => void; disabled?: boolean } | null;
  cancelLabel?: string;
  onCancel: () => void;
  /** Shown above the buttons. */
  error?: string | null;
  busy?: boolean;
}

/**
 * In-app confirm dialog with a primary action, an optional secondary action, and Cancel. Escape and a backdrop click cancel.
 * @param busy Disables the buttons, labels the primary "Working…", and ignores Escape and backdrop clicks.
 */
export function ConfirmDialog({ title, body, primary, secondary = null, cancelLabel = 'Cancel', onCancel, error = null, busy = false }: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onCancel(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel, busy]);
  useEffect(() => { cancelRef.current?.focus(); }, []);

  return (
    <Modal
      display="flex" alignItems="center" justifyContent="center" px={4}
      style={{ background: 'rgba(21,20,15,0.5)' }}
      onClick={() => { if (!busy) onCancel(); }}
      role="dialog" aria-modal="true" aria-label={title}
    >
      <Box
        onClick={(e) => e.stopPropagation()}
        bg="bg.canvas" rounded="16px" borderWidth="1px" borderStyle="solid" borderColor="border.muted"
        boxShadow="xl" p={6} maxW="440px" w="full"
      >
        <Text fontSize="md" fontWeight={700} color="fg" fontFamily="heading" mb={2}>{title}</Text>
        {body.map((line, i) => (
          <Text key={i} fontSize="13px" lineHeight={1.6} mb={i === body.length - 1 ? 4 : 1.5}
            color={line.danger ? 'fg.error' : 'fg.muted'} fontWeight={line.danger ? 600 : 400}>
            {line.text}
          </Text>
        ))}
        {error && <Text fontSize="12.5px" color="fg.error" fontWeight={600} mb={3}>{error}</Text>}
        <Flex gap={2} justify="flex-end" flexWrap="wrap">
          <ChakraButton ref={cancelRef} type="button" onClick={onCancel} disabled={busy} px={3.5} py={2} rounded="10px" fontSize="13px"
            fontWeight={700} fontFamily="heading" bg="transparent" color="fg.muted" cursor="pointer" _hover={{ bg: 'bg.hover', color: 'fg' }}>
            {cancelLabel}
          </ChakraButton>
          {secondary && (
            <ChakraButton type="button" onClick={secondary.onClick} disabled={busy || secondary.disabled} px={3.5} py={2}
              rounded="10px" fontSize="13px" fontWeight={700} fontFamily="heading" borderWidth="1px" borderStyle="solid"
              borderColor="border.muted" bg="bg.canvas" color="fg" cursor="pointer" _hover={{ bg: 'bg.hover' }}
              _disabled={{ opacity: 0.5, cursor: 'not-allowed' }}>
              {secondary.label}
            </ChakraButton>
          )}
          <ChakraButton type="button" onClick={primary.onClick} disabled={busy || primary.disabled} px={3.5} py={2}
            rounded="10px" fontSize="13px" fontWeight={700} fontFamily="heading" cursor="pointer"
            bg={primary.danger ? 'fg.error' : 'fg'} color="bg.canvas" _hover={{ opacity: 0.9 }}
            _disabled={{ opacity: 0.5, cursor: 'not-allowed' }}>
            {busy ? 'Working…' : primary.label}
          </ChakraButton>
        </Flex>
      </Box>
    </Modal>
  );
}

export default ConfirmDialog;
