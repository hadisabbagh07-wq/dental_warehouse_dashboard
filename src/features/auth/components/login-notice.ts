import type { SessionEndReason } from '@/core/api';

/** Why the app sent the user to /login (router state). */
export type LoginNotice = 'not-super-admin' | 'session-expired' | 'account-disabled';

export function noticeFromState(state: unknown): LoginNotice | null {
  if (typeof state !== 'object' || state === null || !('notice' in state)) return null;
  const { notice } = state;
  return notice === 'not-super-admin' || notice === 'session-expired' || notice === 'account-disabled'
    ? notice
    : null;
}

export function fromFromState(state: unknown): string {
  if (typeof state === 'object' && state !== null && 'from' in state) {
    const { from } = state;
    if (typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && from !== '/login') {
      return from;
    }
  }
  return '/';
}

/** The notice /login shows after the server ended the session. */
export const noticeForSessionEnd = (reason: SessionEndReason): LoginNotice =>
  reason === 'account_disabled' ? 'account-disabled' : 'session-expired';
