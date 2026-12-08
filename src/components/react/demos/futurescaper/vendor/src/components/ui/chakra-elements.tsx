import { chakra } from '@chakra-ui/react';

// Chakra v3 types `<Box as="button">` props as a div's, so these wrap the element itself.
/** A `<button>` that takes Chakra style props and keeps the button's own prop types. */
export const ChakraButton = chakra('button');

/** `ChakraButton` with `display: flex`. */
export const ChakraFlexButton = chakra('button', {
  base: {
    display: 'flex',
  },
});

export const ChakraInput = chakra('input');
export const ChakraTextarea = chakra('textarea');
export const ChakraAnchor = chakra('a');
