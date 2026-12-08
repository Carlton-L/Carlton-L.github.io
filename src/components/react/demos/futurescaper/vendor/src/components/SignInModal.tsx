import { useEffect, useState } from 'react';
import { Box, Text } from '@chakra-ui/react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fetchAuthProviders } from '../api/auth';
import { safeNext } from '../utils/safeNext';
import { P } from '../theme/tokens/palette';
import { Modal } from './ui/Modal';

export const OPEN_SIGNIN_EVENT = 'fs:open-signin';

/** Open the sign-in modal from anywhere. */
export function openSignIn(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(OPEN_SIGNIN_EVENT));
}

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path style={{ fill: 'var(--chakra-colors-provider-google-red)' }} d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path style={{ fill: 'var(--chakra-colors-provider-google-blue)' }} d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path style={{ fill: 'var(--chakra-colors-provider-google-yellow)' }} d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path style={{ fill: 'var(--chakra-colors-provider-google-green)' }} d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function LinkedInBug() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" style={{ fill: 'var(--chakra-colors-provider-linkedin-text)' }} aria-hidden="true">
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" />
    </svg>
  );
}

/** The sign-in dialog, mounted once. Opens on `openSignIn()` and shows a button for each provider the backend lists, Google alone until it answers. */
export function SignInModal() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [next, setNext] = useState<string | undefined>(undefined);
  const [marketing, setMarketing] = useState(false);
  const [providers, setProviders] = useState<string[]>(['google']);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const wanted = (e as CustomEvent<{ next?: unknown } | undefined>).detail?.next;
      setNext(typeof wanted === 'string' ? safeNext(wanted) ?? undefined : undefined);
      setOpen(true);
    };
    window.addEventListener(OPEN_SIGNIN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_SIGNIN_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetchAuthProviders()
      .then((list) => { if (!cancelled) setProviders(list); })
      .catch(() => { if (!cancelled) setProviders(['google']); });
    return () => { cancelled = true; };
  }, [open]);

  useEffect(() => { if (user) setOpen(false); }, [user]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  const goLink = (to: string) => { setOpen(false); navigate(to); };

  return (
    <Modal
      layer="signIn"
      display="flex" alignItems="center" justifyContent="center" px={4}
      style={{ background: 'rgba(21,20,15,0.5)' }}
      onClick={() => setOpen(false)}
      role="dialog" aria-modal="true" aria-label="Sign in"
    >
      <Box
        onClick={(e) => e.stopPropagation()}
        bg="bg.canvas" rounded="16px" p={{ base: 6, md: 7 }} w="full" maxW="380px"
        borderWidth="1px" borderStyle="solid" borderColor="border.muted"
        boxShadow="0 24px 60px -20px rgba(21,20,15,0.4)"
      >
        <Text fontSize="18px" fontWeight={800} fontFamily="heading" color="fg" mb={1}>
          Sign in to Futurescaper
        </Text>
        <Text fontSize="13px" color="fg.muted" mb={5} lineHeight={1.5}>
          Get 3 full futurescapes and a full report — free. Plus bigger maps and cloud save.
        </Text>

        {/* design: DR-20261128-provider-signin-buttons */}
        {providers.includes('google') && (
          <button
            type="button"
            onClick={() => login('google', next, { marketing })}
            style={{
              width: '100%', height: 42, display: 'flex', alignItems: 'center', justifyContent: 'center',
              gap: 12, background: 'var(--chakra-colors-provider-google-surface)', color: 'var(--chakra-colors-provider-google-text)', border: '1px solid var(--chakra-colors-provider-google-border)',
              borderRadius: 8, fontSize: 14, fontWeight: 500,
              fontFamily: "'Roboto', system-ui, -apple-system, sans-serif", cursor: 'pointer',
            }}
          >
            <GoogleG />
            Sign in with Google
          </button>
        )}

        {providers.includes('linkedin') && (
          <button
            type="button"
            onClick={() => login('linkedin', next, { marketing })}
            style={{
              width: '100%', height: 42, marginTop: 10, display: 'flex', alignItems: 'center',
              justifyContent: 'center', gap: 10, background: 'var(--chakra-colors-provider-linkedin-surface)', color: 'var(--chakra-colors-provider-linkedin-text)', border: 'none',
              borderRadius: 8, fontSize: 14, fontWeight: 600,
              fontFamily: "system-ui, -apple-system, sans-serif", cursor: 'pointer',
            }}
          >
            <LinkedInBug />
            Sign in with LinkedIn
          </button>
        )}

        {/* design: DR-20261129-marketing-consent */}
        {/* The backend's UserService.CONSENT_TEXT_VERSION (2026-09-consent-v1) records this wording. */}
        <label
          htmlFor="signin-marketing-optin"
          style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginTop: 16, padding: '10px 12px',
                   borderRadius: 8, border: '1px solid var(--chakra-colors-border-muted)', cursor: 'pointer',
                   fontSize: 12.5, lineHeight: 1.45 }}
        >
          <input
            id="signin-marketing-optin"
            type="checkbox"
            checked={marketing}
            onChange={(e) => setMarketing(e.target.checked)}
            style={{ marginTop: 3, width: 16, height: 16, flex: 'none', accentColor: P.amber500 }}
          />
          <Text as="span" color="fg.secondary">
            Email me about Futurity Systems' other tools and research, a few times a year.
            I can stop any time from my dashboard or the link in each email.
          </Text>
        </label>
        <Text fontSize="11px" color="fg.muted" mt={3} lineHeight={1.5} textAlign="center">
          Optional — sign-in works the same either way. By continuing you agree to our{' '}
          <Text as="button" onClick={() => goLink('/terms')} display="inline" color="brand.600" textDecoration="underline" cursor="pointer">Terms</Text>
          {' '}and{' '}
          <Text as="button" onClick={() => goLink('/privacy')} display="inline" color="brand.600" textDecoration="underline" cursor="pointer">Privacy Policy</Text>.
        </Text>
      </Box>
    </Modal>
  );
}

export default SignInModal;
