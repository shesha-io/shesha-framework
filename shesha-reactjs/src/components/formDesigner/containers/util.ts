import { CSSProperties } from 'react';
import { ICommonContainerProps } from '@/interfaces';
import { isDefined } from '@/utils';
import { ContainerDirection } from '../common/interfaces';

import { isNotNullOrWhiteSpace } from '@/utils/nullables';

type AlignmentProps = Pick<
  ICommonContainerProps,
  | 'direction' |
  'justifyContent' |
  'alignItems' |
  'justifyItems' |
  'flexDirection' |
  'justifySelf' |
  'alignSelf' |
  'textJustify' |
  'gap' |
  'gridColumnsCount' |
  'display' |
  'flexWrap'
>;

export const getAlignmentStyle = ({
  direction = 'vertical',
  justifyContent,
  alignItems,
  justifyItems,
  gridColumnsCount,
  display,
  flexDirection,
  justifySelf: _justifySelf,
  alignSelf: _alignSelf,
  textJustify,
  gap,
  flexWrap,
}: AlignmentProps): CSSProperties => {
  const style: CSSProperties = {
    display,
  };

  if (direction === 'horizontal' || display !== 'block') {
    style['justifyContent'] = justifyContent;
    style['alignItems'] = alignItems;
    style['justifyItems'] = justifyItems;
    // Note: justifySelf and alignSelf should be applied to the wrapper element, not the inner container
    // They are handled in the wrapperStyle in containerComponent.tsx
    style['textJustify'] = textJustify;
    style['gap'] = gap;
  }

  if (display === 'flex') {
    style['flexDirection'] = flexDirection;
    style['flexWrap'] = flexWrap;
  }

  if (direction === 'horizontal' && isNotNullOrWhiteSpace(justifyContent)) {
    style['justifyContent'] = justifyContent;
    style['alignItems'] = alignItems;
    style['justifyItems'] = justifyItems;
  }

  if ((display === 'grid' || display === 'inline-grid') && isDefined(gridColumnsCount)) {
    style['gridTemplateColumns'] = `repeat(${gridColumnsCount}, minmax(0, 1fr))`;
  }
  return style;
};

type DirectionProps = Pick<CSSProperties, 'display' | 'flexDirection' | 'gridTemplateColumns'> & Pick<ICommonContainerProps, 'gridColumnsCount'>;

/** Number of columns of a `grid-template-columns` value; `repeat(auto-fill | auto-fit, ...)` is taken as more than one. */
const countGridColumns = (template: string): number => {
  const tracks: string[] = [];
  let depth = 0;
  let track = '';
  // line names ([name]) aren't columns
  for (const char of template.replace(/\[[^\]]*\]/g, ' ')) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (depth === 0 && /\s/.test(char)) {
      if (track !== '') tracks.push(track);
      track = '';
    } else track += char;
  }
  if (track !== '') tracks.push(track);

  return tracks.reduce((count, t) => {
    // repeat(times, tracks): every track of the body is repeated
    const repeat = /^repeat\(\s*([^,]+),(.*)\)$/s.exec(t);
    if (repeat === null) return count + 1;
    const times = Number(repeat[1]);
    return count + (Number.isInteger(times) ? times * countGridColumns(repeat[2] ?? '') : 2);
  }, 0);
};

/**
 * Direction the components of a container are laid out in, by its display settings: where a dragged component goes in.
 * A `gridTemplateColumns` (from a custom style) wins over `gridColumnsCount`, as it does when the container renders.
 */
export const getDirection = ({ display, flexDirection, gridTemplateColumns, gridColumnsCount }: DirectionProps): ContainerDirection => {
  if (display === 'flex' || display === 'inline-flex')
    return (flexDirection ?? '').startsWith('column') ? 'vertical' : 'horizontal';
  if (display === 'grid' || display === 'inline-grid') {
    const columns = isDefined(gridTemplateColumns) ? countGridColumns(String(gridTemplateColumns)) : gridColumnsCount ?? 0;
    return columns > 1 ? 'horizontal' : 'vertical';
  }
  return 'vertical';
};
