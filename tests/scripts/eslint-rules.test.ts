import { ESLint } from 'eslint';
import { beforeAll, describe, expect, it } from 'vitest';

// Lints real snippets with the repo config, as if they lived in a feature (money + storage rules).
const eslint = new ESLint(); // cwd = repo root (vitest runs there);

async function ruleHits(code: string, filePath = 'src/core/utils/use-online-status.ts'): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  const messages = result?.messages ?? [];
  const fatal = messages.find((m) => m.fatal === true);
  if (fatal) throw new Error(`snippet does not parse: ${fatal.message}`);
  return messages
    .map((m) => m.ruleId ?? '')
    .filter((id) => id === 'no-restricted-syntax' || id === 'no-restricted-properties');
}

// The first lint builds the TypeScript program (type-aware rules): seconds, more under coverage.
const LINT_TIMEOUT = 60_000;

describe('ESLint money and storage rules', { timeout: LINT_TIMEOUT }, () => {
  beforeAll(async () => {
    await ruleHits('export const warmUp = 1;');
  }, LINT_TIMEOUT);

  it.each([
    ["export const a = ['1'].map(Number);", 'Number as a reference'],
    ["export const a = window.Number('1');", 'window.Number'],
    ["export const a = new Number('1');", 'new Number'],
    ["export const a = ['1'].map(parseFloat);", 'parseFloat as a reference'],
    ["export const a = Number.parseFloat('1');", 'Number.parseFloat'],
    ['export const a = (1).toFixed(2);', 'toFixed'],
    ["export const a = parseInt('1', 10);", 'bare parseInt'],
    ["export const a = window.parseInt('1', 10);", 'window.parseInt'],
    ['export const a = Number.prototype.toFixed.call(1, 2);', 'toFixed via call'],
    ['export const a = top?.localStorage;', 'top.localStorage'],
    ['export const a = document.defaultView?.localStorage;', 'defaultView.localStorage'],
    ['const { localStorage: a } = window;\nexport { a };', 'destructured localStorage'],
  ])('rejects %s (%s)', async (code) => {
    expect(await ruleHits(code)).not.toEqual([]);
  });

  it('allows Number.parseInt and sessionStorage', async () => {
    const code = "export const a = Number.parseInt('1', 10);\nexport const b = window.sessionStorage;";
    expect(await ruleHits(code)).toEqual([]);
  });

  it('allows Number as a type', async () => {
    expect(await ruleHits('export const f = (x: Number): string => String(x);')).toEqual([]);
  });

  it('allows unrelated properties named Number', async () => {
    expect(await ruleHits('export const n = (row: { Number: string }) => row.Number;')).toEqual([]);
  });

  it('lets the fake backend use Number but not floats', async () => {
    const fake = 'src/fake/handlers/index.ts';
    expect(await ruleHits("export const a = Number('1');", fake)).toEqual([]);
    expect(await ruleHits("export const a = parseFloat('1');", fake)).not.toEqual([]);
    expect(await ruleHits('export const a = (1).toFixed(2);', fake)).not.toEqual([]);
  });
});
