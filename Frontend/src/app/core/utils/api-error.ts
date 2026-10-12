/**
 * Turns any HTTP error into one short, user-friendly sentence. Prefers the
 * API's own message, joins validation error arrays (Identity returns one
 * reason per entry), and special-cases network/429 so raw English framework
 * messages never reach the UI.
 */
export function extractApiError(err: any, fallback: string): string {
  if (err?.status === 429) {
    return 'Too many attempts. Please wait a minute and try again.';
  }

  const rawMessage = [err?.message, typeof err?.error === 'string' ? err.error : '', err?.error?.message, err?.error?.title]
    .filter(Boolean)
    .join(' ');

  const looksLikeNetworkFailure =
    err?.status === 0 ||
    err?.error instanceof ProgressEvent ||
    /failed to fetch|networkerror|cors|blocked by cors/i.test(rawMessage);

  if (looksLikeNetworkFailure) {
    return 'Cannot reach the server. Check your connection and try again.';
  }

  const body = err?.error;
  if (body?.errors?.length) {
    const list: string[] = body.errors;
    return list.join(' ');
  }
  return body?.message || body?.title || rawMessage || fallback;
}
