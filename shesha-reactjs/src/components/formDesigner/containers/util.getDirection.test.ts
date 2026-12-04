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

  it('counts the columns of a grid template from a custom style, over the columns count', () => {
    expect(getDirection({ display: 'grid', gridColumnsCount: 1, gridTemplateColumns: '1fr 1fr' })).toBe('horizontal');
    expect(getDirection({ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' })).toBe('horizontal');
    expect(getDirection({ display: 'inline-grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))' })).toBe('horizontal');
    expect(getDirection({ display: 'grid', gridTemplateColumns: '[start] minmax(0, 1fr) [end]' })).toBe('vertical');
    expect(getDirection({ display: 'grid', gridColumnsCount: 3, gridTemplateColumns: 'repeat(1, 1fr)' })).toBe('vertical');
    expect(getDirection({ display: 'grid', gridTemplateColumns: 'repeat(1, 1fr 1fr)' })).toBe('horizontal');
    expect(getDirection({ display: 'grid', gridTemplateColumns: 'repeat(1, [a] minmax(0, 1fr) [b])' })).toBe('vertical');
  });
});
