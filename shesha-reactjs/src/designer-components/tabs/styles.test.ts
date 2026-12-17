import { cornersFromCss, cornersFromStyle } from './styles';

describe('cornersFromCss', () => {
  it('expands one to four values in CSS order', () => {
    expect(cornersFromCss(17)).toEqual({ topLeft: '17px', topRight: '17px', bottomRight: '17px', bottomLeft: '17px' });
    expect(cornersFromCss('1px 2px')).toEqual({ topLeft: '1px', topRight: '2px', bottomRight: '1px', bottomLeft: '2px' });
    expect(cornersFromCss('1px 2px 3px')).toEqual({ topLeft: '1px', topRight: '2px', bottomRight: '3px', bottomLeft: '2px' });
    expect(cornersFromCss('1px 2px 3px 4px')).toEqual({ topLeft: '1px', topRight: '2px', bottomRight: '3px', bottomLeft: '4px' });
  });

  it('keeps a CSS function whole, spaces and slashes included', () => {
    expect(cornersFromCss('calc(8px + 2px) 0 calc(100% / 4) 1px')).toEqual({
      topLeft: 'calc(8px + 2px)', topRight: '0', bottomRight: 'calc(100% / 4)', bottomLeft: '1px',
    });
  });

  it('keeps both radii of elliptical corners', () => {
    expect(cornersFromCss('10px 5px / 20px')).toEqual({ topLeft: '10px 20px', topRight: '5px 20px', bottomRight: '10px 20px', bottomLeft: '5px 20px' });
    expect(cornersFromCss('1px 2px 3px 4px / 5px 6px 7px 8px')).toEqual({ topLeft: '1px 5px', topRight: '2px 6px', bottomRight: '3px 7px', bottomLeft: '4px 8px' });
    expect(cornersFromCss('calc(100% / 4) / 2px')).toEqual({ topLeft: 'calc(100% / 4) 2px', topRight: 'calc(100% / 4) 2px', bottomRight: 'calc(100% / 4) 2px', bottomLeft: 'calc(100% / 4) 2px' });
  });

  it('is undefined when nothing is set', () => {
    expect(cornersFromCss(undefined)).toBeUndefined();
    expect(cornersFromCss('')).toBeUndefined();
    expect(cornersFromCss('   ')).toBeUndefined();
  });
});

describe('cornersFromStyle', () => {
  it('lets whichever radius is declared last win, as CSS does', () => {
    expect(cornersFromStyle({ borderTopLeftRadius: 20, borderRadius: 5 })).toEqual({ topLeft: '5px', topRight: '5px', bottomRight: '5px', bottomLeft: '5px' });
    expect(cornersFromStyle({ borderRadius: 5, borderTopLeftRadius: 20 })).toEqual({ topLeft: 20, topRight: '5px', bottomRight: '5px', bottomLeft: '5px' });
  });

  it('is empty when the style sets no radius', () => {
    expect(cornersFromStyle({ color: 'red' })).toEqual({});
    expect(cornersFromStyle(undefined)).toEqual({});
  });
});
