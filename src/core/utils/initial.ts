/**
 * The letter shown in an avatar: the first letter of the first word, skipping the Arabic
 * article "ال" (المدير العام → م). Empty names give an empty string.
 */
export function avatarInitial(name: string): string {
  const word = name.trim().split(/\s+/)[0] ?? '';
  const stem = word.startsWith('ال') && word.length > 2 ? word.slice(2) : word;
  return Array.from(stem)[0] ?? '';
}

/**
 * Two letters for a product tile: the first letters of the first two words that start with a
 * letter (كومبوزيت ضوئي فيلتك → كض, "باراسيتامول 500 ملغ" → بم). One word gives one letter.
 */
export function twoInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((word) => /^\p{L}/u.test(word));
  return words
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? '')
    .join('');
}
