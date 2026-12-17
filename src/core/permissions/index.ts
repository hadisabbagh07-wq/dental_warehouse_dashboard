/** Roles the API knows today; any other value is treated as "not super admin". */
export type UserRole = 'super_admin' | 'admin' | 'worker';

/** The dashboard is for `super_admin` only (CLAUDE.md, Auth & roles). The server stays the authority. */
export function isSuperAdmin(user: { readonly role: string } | null | undefined): boolean {
  return user?.role === 'super_admin';
}
