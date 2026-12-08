import { useCallback, useEffect, useState } from 'react';
import { Button, Flex, Text } from '@chakra-ui/react';
import { AlertTriangle, Check, Cloud, Loader2 } from 'lucide-react';
import { Tooltip } from './ui/Tooltip';
import { useAuth } from '../context/AuthContext';
import { openSignIn } from './SignInModal';
import { ConfirmDialog } from './ui/ConfirmDialog';
import type { SaveController } from '../hooks/useSaveFuturescape';

interface SaveButtonProps {
  controller: SaveController;
  hasContent: boolean;
}

/**
 * Saves the working map privately to the dashboard, and binds Cmd/Ctrl+S while mounted. Signed out, it opens sign-in.
 * @param hasContent False disables Save.
 */
export function SaveButton({ controller, hasContent }: SaveButtonProps) {
  const { phase, lastAction, errorMessage, savedId, isDirty, publishEnabled, save, conflict, overwriteConflict, reloadFromCloud, dismissConflict } = controller;
  const { user } = useAuth();
  const [resolving, setResolving] = useState(false);

  // The backend answers an anonymous save with 401.
  const handleSave = useCallback(() => {
    if (!user) { openSignIn(); return; }
    void save();
  }, [user, save]);

  const isWorking = phase === 'saving';
  const mine = lastAction === 'save' || lastAction === null;
  const upToDate = !!savedId && !isDirty && !isWorking;
  const disabled = !publishEnabled || isWorking || !hasContent || upToDate;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!disabled) handleSave();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [disabled, handleSave]);

  const justSaved = phase === 'done' && mine;
  const showSavedState = justSaved || upToDate;

  const label = isWorking && mine
    ? 'Saving…'
    : showSavedState
      ? 'Saved'
      : phase === 'error' && mine
        ? 'Save failed'
        : 'Save';

  const tooltip = !publishEnabled
    ? 'Cloud save is not enabled on this deployment'
    : !hasContent
      ? 'Add some consequences first'
      : phase === 'error' && mine && errorMessage
        ? errorMessage
        : upToDate
          ? 'All changes saved'
          : savedId
            ? 'Update your saved map (⌘S)'
            : 'Save privately to your dashboard (⌘S)';

  return (
    <Flex align="center" gap={2}>
    {conflict && (
      <ConfirmDialog
        title="Saved elsewhere since you opened it"
        body={[
          { text: 'This futurescape was saved from another device or tab after this copy was loaded, so saving now would overwrite that version.' },
          { text: '“Reload their version” discards the edits made here; “Overwrite with mine” replaces their version with this one.', danger: true },
        ]}
        primary={{ label: 'Overwrite with mine', onClick: () => { setResolving(true); void overwriteConflict().finally(() => setResolving(false)); }, danger: true }}
        secondary={{ label: 'Reload their version', onClick: () => { setResolving(true); void reloadFromCloud().finally(() => setResolving(false)); } }}
        onCancel={dismissConflict}
        busy={resolving}
      />
    )}
    <Tooltip content={tooltip}>
      <Button
        onClick={disabled ? undefined : handleSave}
        size="sm"
        rounded="lg"
        fontWeight="medium"
        borderWidth="1px"
        bg={justSaved ? 'green.500' : 'bg.hover'}
        color={justSaved ? 'white' : phase === 'error' && mine ? 'fg.error' : upToDate ? 'fg.muted' : 'fg'}
        borderColor={justSaved ? 'green.400' : phase === 'error' && mine ? 'red.400' : 'border'}
        disabled={disabled}
        style={disabled && !isWorking && !showSavedState ? { opacity: 0.55, cursor: 'not-allowed' } : upToDate && !justSaved ? { cursor: 'default' } : undefined}
        _hover={{ bg: !disabled && phase === 'idle' ? 'bg.emphasized' : undefined }}
      >
        <Flex align="center" gap={2}>
          {showSavedState ? (
            <Check size={14} />
          ) : phase === 'error' && mine ? (
            <AlertTriangle size={14} />
          ) : isWorking && mine ? (
            <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
          ) : (
            <Cloud size={14} />
          )}
          <Text fontSize="sm">{label}</Text>
        </Flex>
      </Button>
    </Tooltip>
      {phase === 'error' && mine && errorMessage && (
        <Text fontSize="xs" color="fg.error" maxW="220px" lineHeight={1.2} truncate>
          {errorMessage}
        </Text>
      )}
    </Flex>
  );
}
