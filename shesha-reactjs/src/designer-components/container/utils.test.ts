import { getItemsAlign, getItemsDirection } from './utils';

describe('getItemsDirection', () => {
  it('is vertical for a block container', () => {
    expect(getItemsDirection({ display: 'block' })).toBe('vertical');
    expect(getItemsDirection({})).toBe('vertical');
  });

  it('follows the flex direction', () => {
    expect(getItemsDirection({ display: 'flex' })).toBe('horizontal');
    expect(getItemsDirection({ display: 'flex', flexDirection: 'row-reverse' })).toBe('horizontal');
    expect(getItemsDirection({ display: 'flex', flexDirection: 'column' })).toBe('vertical');
  });

  it('is horizontal for a grid with more than one column', () => {
    expect(getItemsDirection({ display: 'grid', gridColumnsCount: 3 })).toBe('horizontal');
    expect(getItemsDirection({ display: 'inline-grid', gridColumnsCount: 1 })).toBe('vertical');
    expect(getItemsDirection({ display: 'grid' })).toBe('vertical');
  });
});

describe('getItemsAlign', () => {
  it('is undefined for a container that is not flex', () => {
    expect(getItemsAlign({ display: 'block', justifyContent: 'center' })).toBeUndefined();
    expect(getItemsAlign({ display: 'grid', justifyContent: 'end' })).toBeUndefined();
  });

  it('follows justify-content along a row', () => {
    expect(getItemsAlign({ display: 'flex', justifyContent: 'left' })).toBe('start');
    expect(getItemsAlign({ display: 'flex', justifyContent: 'center' })).toBe('center');
    expect(getItemsAlign({ display: 'flex', justifyContent: 'right' })).toBe('end');
    expect(getItemsAlign({ display: 'flex', justifyContent: 'space-between' })).toBe('start');
    expect(getItemsAlign({ display: 'flex', justifyContent: 'space-evenly' })).toBe('center');
    expect(getItemsAlign({ display: 'flex' })).toBe('start');
  });

  it('follows justify-content down a column, where left and right do not apply', () => {
    expect(getItemsAlign({ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' })).toBe('end');
    expect(getItemsAlign({ display: 'flex', flexDirection: 'column', justifyContent: 'right' })).toBe('start');
  });

  it('swaps the flex ends in a reversed direction, but not start and end', () => {
    expect(getItemsAlign({ display: 'flex', flexDirection: 'row-reverse', justifyContent: 'flex-start' })).toBe('end');
    expect(getItemsAlign({ display: 'flex', flexDirection: 'row-reverse', justifyContent: 'flex-end' })).toBe('start');
    expect(getItemsAlign({ display: 'flex', flexDirection: 'column-reverse' })).toBe('end');
    expect(getItemsAlign({ display: 'flex', flexDirection: 'row-reverse', justifyContent: 'end' })).toBe('end');
  });
});
