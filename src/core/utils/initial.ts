/**
 * The letter shown in an avatar: the first letter of the first word, skipping the Arabic
 * article "ال" (المدير العام → م). Empty names give an empty string.
 */
export function avatarInitial(name: string): string {
  const word = name.trim().split(/\s+/)[0] ?? '';
  const stem = word.startsWith('ال') && word.length > 2 ? word.slice(2) : word;
  return Array.from(stem)[0] ?? '';
}
