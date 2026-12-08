import React, { useCallback, useEffect, useRef } from 'react';
import { Flex, Text } from '@chakra-ui/react';
import { Undo2, X } from 'lucide-react';
import { ChakraButton } from './ui/chakra-elements';
import { P } from '../theme/tokens/palette';

const AMBER = P.amber500;

export interface ArrangeUndoToastProps {
  /** How long the offer stands, in ms. */
  durationMs: number;
  onUndo: () => void;
  onExpire: () => void;
}

/** The "Map re-arranged · Undo" toast. It counts down `durationMs`, pauses while hovered or focused, and calls `onExpire` at zero or on Dismiss. */
export function ArrangeUndoToast({ durationMs, onUndo, onExpire }: ArrangeUndoToastProps) {
  const barRef = useRef<HTMLDivElement | null>(null);
  const secondsRef = useRef<HTMLElement | null>(null);
  const pausedRef = useRef(false);
  const onExpireRef = useRef(onExpire);
  useEffect(() => { onExpireRef.current = onExpire; }, [onExpire]);


  useEffect(() => {
    const steps = Math.max(1, Math.round(durationMs / 1000));
    const stepped = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let left = durationMs;
    let last = performance.now();
    let shownSeconds = -1;
    let frame = requestAnimationFrame(function tick(now: number) {
      const dt = now - last;
      last = now;
      if (!pausedRef.current) left -= dt;
      const p = Math.max(0, left / durationMs);
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${stepped ? Math.ceil(p * steps) / steps : p})`;
      }
      const secs = Math.max(1, Math.ceil(left / 1000));
      if (secs !== shownSeconds && secondsRef.current) {
        secondsRef.current.textContent = `${secs}s`;
        shownSeconds = secs;
      }
      if (left <= 0) { onExpireRef.current(); return; }
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [durationMs]);

  const pause = useCallback(() => { pausedRef.current = true; }, []);
  const resume = useCallback(() => { pausedRef.current = false; }, []);

  return (
    <Flex
      role="status"
      aria-label={`Map re-arranged. Undo available for ${Math.round(durationMs / 1000)} seconds.`}
      position="absolute"
      bottom="28px"
      left="50%"
      zIndex={20}
      align="center"
      gap="10px"
      pl={4}
      pr={2}
      py="10px"
      overflow="hidden"
      backdropFilter="blur(8px)"
      rounded="lg"
      shadow="lg"
      border="1px solid"
      fontSize="sm"
      fontWeight="medium"
      className="arrange-undo-toast"
      onMouseEnter={pause}
      onMouseLeave={resume}
      onFocus={pause}
      onBlur={resume}
      style={{
        transform: 'translateX(-50%)',
        backgroundColor: 'rgba(255, 255, 255, 0.92)',
        color: '#2A3037',
        borderColor: P.paperEdge,
      }}
    >
      <div
        ref={barRef}
        aria-hidden="true"
        style={{
          position: 'absolute', left: 0, bottom: 0, height: 3, width: '100%',
          transformOrigin: 'left center', transform: 'scaleX(1)', backgroundColor: AMBER,
        }}
      />
      <Flex align="center" gap="8px" position="relative">
        <Undo2 style={{ width: 15, height: 15, color: AMBER, flex: 'none' }} />
        Map re-arranged
      </Flex>
      <ChakraButton
        onClick={onUndo}
        position="relative"
        px={2}
        py="4px"
        rounded="md"
        bg="transparent"
        fontSize="sm"
        fontWeight={700}
        lineHeight={1.2}
        _hover={{ textDecoration: 'underline' }}
        style={{ color: '#8A5E07' }}
      >
        Undo
      </ChakraButton>
      <Text
        as="span"
        ref={secondsRef as React.Ref<HTMLParagraphElement>}
        position="relative"
        fontSize="xs"
        style={{ color: '#79808A', fontVariantNumeric: 'tabular-nums', minWidth: '26px' }}
      >
        {Math.round(durationMs / 1000)}s
      </Text>
      <ChakraButton
        onClick={() => onExpireRef.current()}
        aria-label="Dismiss"
        position="relative"
        p="4px"
        rounded="md"
        bg="transparent"
        opacity={0.6}
        _hover={{ opacity: 1 }}
        style={{ color: P.inkSecondary }}
      >
        <X style={{ width: 14, height: 14 }} />
      </ChakraButton>
    </Flex>
  );
}
