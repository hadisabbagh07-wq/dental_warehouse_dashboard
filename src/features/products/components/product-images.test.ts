import { describe, expect, it } from 'vitest';
import { productsCopy } from '../copy';
import { imagesProblem, moveImage } from './product-images';

const copy = productsCopy.photos;
const file = (type: string, bytes = 1) => new File([new Uint8Array(bytes)], 'x', { type });

describe('product photos', () => {
  it('allows jpg / png / webp of at most 4 MB, 6 in all with the current ones', () => {
    expect(imagesProblem([file('image/jpeg'), file('image/webp')], 4)).toBeNull();
    expect(imagesProblem([file('image/gif')], 0)).toBe(copy.notImage);
    expect(imagesProblem([file('image/png', 4 * 1024 * 1024 + 1)], 0)).toBe(copy.tooBig);
    expect(imagesProblem([file('image/png'), file('image/png')], 5)).toBe(copy.tooMany(1));
    expect(copy.tooMany(0)).toBe(copy.full);
  });

  it('moves one photo a place and keeps every id (the server needs them all)', () => {
    expect(moveImage([1, 2, 3], 1, 1)).toEqual([2, 1, 3]);
    expect(moveImage([1, 2, 3], 3, -1)).toEqual([1, 3, 2]);
    expect(moveImage([1, 2, 3], 1, -1)).toEqual([1, 2, 3]);
    expect(moveImage([1, 2, 3], 9, 1)).toEqual([1, 2, 3]);
  });
});
