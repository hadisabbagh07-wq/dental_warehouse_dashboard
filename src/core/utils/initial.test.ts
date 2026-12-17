import { describe, expect, it } from 'vitest';
import { avatarInitial } from './initial';

describe('avatarInitial', () => {
  it.each([
    ['المدير العام', 'م'],
    ['  سامر الخطيب ', 'س'],
    ['ال', 'ا'],
    ['Rami', 'R'],
    ['', ''],
    ['   ', ''],
  ])('%j → %j', (name, initial) => {
    expect(avatarInitial(name)).toBe(initial);
  });
});
