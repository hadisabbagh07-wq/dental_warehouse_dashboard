import { describe, expect, it } from 'vitest';
import { avatarInitial, twoInitials } from './initial';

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

describe('twoInitials', () => {
  it.each([
    ['كومبوزيت ضوئي فيلتك Z350', 'كض'],
    ['باراسيتامول 500 ملغ', 'بم'],
    ['شاش معقم 10×10', 'شم'],
    ['Latex gloves', 'Lg'],
    ['مرهم', 'م'],
    ['500', ''],
  ])('%j → %j', (name, initials) => {
    expect(twoInitials(name)).toBe(initials);
  });
});
