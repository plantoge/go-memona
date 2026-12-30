type KeyState = { revoked: boolean; expires_at?: string };

// Presentation only: retain the original list for audit and rotation checks.
export function visibleKeys<T extends KeyState>(keys: readonly T[]): T[] {
  return keys.filter(key => !key.revoked);
}

export function keyIsActive(key: KeyState, now = Date.now()): boolean {
  return !key.revoked && (!key.expires_at || new Date(key.expires_at).getTime() > now);
}

export function keyStatus(key: KeyState): string {
  return keyIsActive(key) ? 'Aktif' : 'Nonaktif';
}
