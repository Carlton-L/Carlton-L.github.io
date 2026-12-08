/** Returns `raw` when it is a relative in-app path, or null. Rejects protocol-relative, absolute and backslash URLs, like the server's `_safe_next_path`. */
export function safeNext(raw: string | null | undefined): string | null {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\') || raw.includes('://')) return null;
  return raw;
}
