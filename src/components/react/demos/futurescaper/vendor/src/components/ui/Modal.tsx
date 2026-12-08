import { createPortal } from 'react-dom';
import { Box, type BoxProps } from '@chakra-ui/react';

export interface ModalProps extends BoxProps {
  layer?: 'modal' | 'signIn';
}

// design: DR-20261129-layer-order
/** The full-screen layer a dialog sits in, in a portal on <body> at the modal or sign-in layer. The dialog brings its own backdrop, card, Escape and focus handling. */
export function Modal({ layer = 'modal', children, ...overlay }: ModalProps) {
  return createPortal(
    <Box position="fixed" inset={0} zIndex={layer} {...overlay}>{children}</Box>,
    document.body,
  );
}
