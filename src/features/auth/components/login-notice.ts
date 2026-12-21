/** Why the app sent the user to /login (router state). */
export type LoginNotice = 'not-super-admin' | 'session-expired';

export function noticeFromState(state: unknown): LoginNotice | null {
  if (typeof state !== 'object' || state === null || !('notice' in state)) return null;
  const { notice } = state;
  return notice === 'not-super-admin' || notice === 'session-expired' ? notice : null;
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
