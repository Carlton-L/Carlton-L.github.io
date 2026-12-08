import { useState } from 'react';
import { Box, Button, Flex, Text } from '@chakra-ui/react';
import { AlertTriangle, Check, Globe, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { SaveController } from '../hooks/useSaveFuturescape';

interface PublishButtonProps {
  controller: SaveController;
  hasContent: boolean;
}

const PUBLISH_UI_ENABLED = false;

// design: DR-20261130-publishing-is-sharing
/** Publish-to-gallery button with a confirmation popover. Renders nothing while `PUBLISH_UI_ENABLED` is false. */
export function PublishButton({ controller, hasContent }: PublishButtonProps) {
  const { phase, lastAction, errorMessage, savedSlug, isPublished, publishEnabled, publish } = controller;
  const [confirmOpen, setConfirmOpen] = useState(false);
  const navigate = useNavigate();

  const isWorking = phase === 'saving';
  const mine = lastAction === 'publish';
  const disabled = !publishEnabled || isWorking || !hasContent;

  const handleConfirm = async () => {
    setConfirmOpen(false);
    await publish();
  };

  if (!PUBLISH_UI_ENABLED) return null;

  if (!publishEnabled) {
    return (
      <Box>
        <Button size="sm" w="full" rounded="lg" fontWeight="medium" bg="bg.hover" color="fg"
          borderWidth="1px" borderColor="border" disabled
          style={{ opacity: 0.55, cursor: 'not-allowed' }}>
          <Box as={Globe} w={4} h={4} mr={2} />
          Publish to gallery
        </Button>
        <Text fontSize="xs" color="fg.muted" mt={1} textAlign="center">
          Publishing — coming soon
        </Text>
      </Box>
    );
  }

  return (
    <Box position="relative">
      <Button
        onClick={() => !disabled && setConfirmOpen((o) => !o)}
        size="sm"
        w="full"
        rounded="lg"
        fontWeight="medium"
        borderWidth="1px"
        bg={phase === 'done' && mine ? 'green.500' : 'bg.hover'}
        color={phase === 'done' && mine ? 'white' : 'fg'}
        borderColor={phase === 'done' && mine ? 'green.400' : phase === 'error' && mine ? 'red.400' : 'border'}
        disabled={disabled}
        style={disabled && !isWorking ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
        _hover={{ bg: !disabled && phase === 'idle' ? 'bg.emphasized' : undefined }}
      >
        {phase === 'done' && mine ? (
          <Box as={Check} w={4} h={4} mr={2} />
        ) : phase === 'error' && mine ? (
          <Box as={AlertTriangle} w={4} h={4} mr={2} />
        ) : isWorking && mine ? (
          <Box as={Loader2} w={4} h={4} mr={2} style={{ animation: 'spin 1s linear infinite' }} />
        ) : (
          <Box as={Globe} w={4} h={4} mr={2} />
        )}
        {isWorking && mine
          ? 'Publishing…'
          : phase === 'done' && mine
            ? 'Published'
            : isPublished
              ? 'Update published version'
              : 'Publish to gallery…'}
      </Button>

      {isPublished && savedSlug && !isWorking && (
        <Text
          fontSize="xs" color="fg.muted" mt={1} textAlign="center"
          textDecoration="underline" cursor="pointer"
          onClick={() => navigate(`/view/${savedSlug}`)}
        >
          View in gallery
        </Text>
      )}

      {phase === 'error' && mine && errorMessage && (
        <Text fontSize="xs" color="red.400" mt={1}>{errorMessage}</Text>
      )}

      {confirmOpen && (
        <Box
          position="absolute"
          bottom="calc(100% + 8px)"
          left={0}
          right={0}
          p={3}
          bg="bg"
          border="1px solid"
          borderColor="border.muted"
          rounded="lg"
          boxShadow="lg"
          zIndex={30}
        >
          <Flex align="center" gap={2} mb={1.5}>
            <Box as={Globe} w={4} h={4} color="fg.muted" />
            <Text fontSize="sm" fontWeight="semibold" color="fg">Publish to the public gallery?</Text>
          </Flex>
          <Text fontSize="xs" color="fg.muted" lineHeight={1.5} mb={2.5}>
            Anyone will be able to find and read this futurescape — its map,
            report, and description. Your added source context stays private.
            You can make it private again anytime from your dashboard.
          </Text>
          <Flex gap={2}>
            <Button size="xs" flex={1} rounded="md" bg="brand" color="fg.onBrand"
              _hover={{ bg: 'brand.hover' }} onClick={() => void handleConfirm()}>
              Publish
            </Button>
            <Button size="xs" flex={1} rounded="md" bg="bg.hover" color="fg"
              borderWidth="1px" borderColor="border" _hover={{ bg: 'bg.active' }}
              onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
          </Flex>
        </Box>
      )}
    </Box>
  );
}
