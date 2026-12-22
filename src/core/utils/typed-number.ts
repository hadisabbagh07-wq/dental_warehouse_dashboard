const ARABIC_DIGITS = /[٠-٩]/g;

/**
 * Typed text → the exact decimal string sent to the server (Arabic-Indic digits, "٫" and
 * thousands separators accepted). Never parsed into a number.
 */
export function normaliseTypedNumber(text: string): string {
  return text
    .trim()
    .replace(ARABIC_DIGITS, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/٫/g, '.')
    .replace(/[,،٬\s]/g, '');
}
