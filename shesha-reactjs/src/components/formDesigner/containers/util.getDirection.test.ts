import { getDirection } from './util';

describe('getDirection', () => {
  it.each(['flex', 'inline-flex'])('follows the flex direction of a %s layout', (display) => {
    expect(getDirection({ display, flexDirection: 'row' })).toBe('horizontal');
    expect(getDirection({ display, flexDirection: 'column-reverse' })).toBe('vertical');
  });

  it('is horizontal for a grid of more than one column, otherwise vertical', () => {
    expect(getDirection({ display: 'grid', gridColumnsCount: 3 })).toBe('horizontal');
    expect(getDirection({ display: 'grid', gridColumnsCount: 1 })).toBe('vertical');
    expect(getDirection({ display: 'block' })).toBe('vertical');
  });
});
