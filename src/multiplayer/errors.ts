// RTDB get() can throw a plain Error; Auth and RTDB writes normally include a code.
export function roomError(error: unknown): string {
  const code = String(error && typeof error === 'object' && 'code' in error ? error.code : '');
  const message = error instanceof Error ? error.message : String(error);
  const detail = (code + ' ' + message).toLowerCase();
  if (/permission[_ -]denied/.test(detail)) return 'databaseDenied';
  if (/network-request-failed|offline|network error|disconnected/.test(detail)) return 'networkFailed';
  if (/auth\//.test(detail)) return 'authenticationFailed';
  if (['unconfigured','wrongGame','conflict','blink','roomMissing','roomExpired','moveExpired'].includes(message)) return message;
  return 'failed';
}
