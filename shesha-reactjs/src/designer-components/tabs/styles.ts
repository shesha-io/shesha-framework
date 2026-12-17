import { createStyles } from '@/styles';
import { ITabsComponentProps } from './models';
import { backgroundCss, backgroundStyles, borderCornerOf, borderCss, borderLinesStyles, borderSideOf, borderRadiusStyles, cssPropertiesToString, dimensionsStyles, fontStyles, marginStyles, paddingStyles, shadowStyles } from '../_common/styles/utils';
import { IBorderValue } from '../_settings/utils';
import { isDefined, isNullOrWhiteSpace } from '@/utils';
import { addPx } from '@/utils/style';
import { CSSProperties } from 'react';

type Corners = { topLeft?: string | number | undefined; topRight?: string | number | undefined; bottomLeft?: string | number | undefined; bottomRight?: string | number | undefined };

const cornersFromBorder = (border: IBorderValue | undefined): Corners | undefined => {
  if (!isDefined(border)) return undefined;
  return { topLeft: borderCornerOf(border, 'topLeft'), topRight: borderCornerOf(border, 'topRight'), bottomLeft: borderCornerOf(border, 'bottomLeft'), bottomRight: borderCornerOf(border, 'bottomRight') };
};

// Horizontal and vertical radii, split outside parentheses so `calc(8px + 2px)` stays one value.
const radiusValues = (value: string): [string[], string[]] => {
  const horizontal: string[] = [];
  const vertical: string[] = [];
  let values = horizontal;
  let current = '';
  let depth = 0;
  const flush = (): void => {
    if (current !== '') values.push(current);
    current = '';
  };
  for (const char of value) {
    if (char === '(') depth++;
    if (char === ')') depth = Math.max(0, depth - 1);
    if (depth === 0 && char === '/') {
      flush();
      values = vertical;
    } else if (depth === 0 && /\s/.test(char)) {
      flush();
    } else {
      current += char;
    }
  }
  flush();
  return [horizontal, vertical];
};

// CSS order: top-left, top-right, bottom-right, bottom-left.
const expandCorners = ([first, second = first, third = first, fourth = second]: string[]): string[] | undefined =>
  first === undefined || second === undefined || third === undefined || fourth === undefined ? undefined : [first, second, third, fourth];

export const cornersFromCss = (value: CSSProperties['borderRadius']): Corners | undefined => {
  if (value === undefined || value === '') return undefined;
  const [horizontal, vertical] = radiusValues(typeof value === 'number' ? `${value}px` : value);
  const h = expandCorners(horizontal);
  if (!isDefined(h)) return undefined;
  const v = expandCorners(vertical);
  // An elliptical corner keeps both radii, as its longhand takes them.
  const corner = (index: number): string => isDefined(v) ? `${h[index]} ${v[index]}` : h[index] ?? '';
  return { topLeft: corner(0), topRight: corner(1), bottomRight: corner(2), bottomLeft: corner(3) };
};

const LONGHAND_CORNERS: Record<string, keyof Corners> = {
  borderTopLeftRadius: 'topLeft', borderTopRightRadius: 'topRight', borderBottomRightRadius: 'bottomRight', borderBottomLeftRadius: 'bottomLeft',
};

// Read in declaration order, so a later shorthand or longhand wins as it would in CSS.
export const cornersFromStyle = (style: CSSProperties | undefined): Corners => {
  let corners: Corners = {};
  Object.entries(style ?? {}).forEach(([property, value]: [string, unknown]) => {
    if (property === 'borderRadius') {
      corners = { ...corners, ...cornersFromCss(typeof value === 'number' || typeof value === 'string' ? value : undefined) };
      return;
    }
    const corner = LONGHAND_CORNERS[property];
    if (isDefined(corner) && (typeof value === 'number' || (typeof value === 'string' && value !== ''))) corners[corner] = value;
  });
  return corners;
};

const cornerCss = (value: string | number | undefined): string =>
  typeof value === 'string' && /\s/.test(value.trim()) ? value : addPx(value ?? 0) ?? String(value);

const cornerRadiusStyles = (corners: Corners | undefined): string => isDefined(corners)
  ? `
    border-top-left-radius: ${cornerCss(corners.topLeft)};
    border-top-right-radius: ${cornerCss(corners.topRight)};
    border-bottom-right-radius: ${cornerCss(corners.bottomRight)};
    border-bottom-left-radius: ${cornerCss(corners.bottomLeft)};
  `
  : '';

const RADIUS_PROPERTIES = ['borderRadius', 'borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomRightRadius', 'borderBottomLeftRadius'] as const;

export const useStyles = createStyles(({ css, cx, token }, { model, cardStyleCss, activeCardStyleCss }: { model: ITabsComponentProps; cardStyleCss?: CSSProperties | undefined; activeCardStyleCss?: CSSProperties | undefined }) => {
  const tabType = model.tabType ?? 'card';

  const isLeft = model.tabPosition === 'left';
  const isRight = model.tabPosition === 'right';
  const isTop = (model.tabPosition ?? 'top') === 'top';
  const isBottom = model.tabPosition === 'bottom';

  const borderRadius: IBorderValue = {
    radiusType: 'custom',
    radius: {
      topLeft: isTop || isLeft ? 0 : borderCornerOf(model.border, 'topLeft'),
      topRight: isTop || isRight ? 0 : borderCornerOf(model.border, 'topRight'),
      bottomLeft: isBottom || isLeft ? 0 : borderCornerOf(model.border, 'bottomLeft'),
      bottomRight: isBottom || isRight ? 0 : borderCornerOf(model.border, 'bottomRight'),
    },
  };

  const toBorderLines = (border: IBorderValue | undefined): IBorderValue => ({
    borderType: 'custom',
    border: {
      top: borderSideOf(border, 'top'),
      right: borderSideOf(border, 'right'),
      bottom: borderSideOf(border, 'bottom'),
      left: borderSideOf(border, 'left'),
    },
  });
  const borderLines = toBorderLines(model.border);
  // antd draws a tab card's border from one line, so take the side that faces the content.
  const cardBorderLines = isDefined(model.card?.border) ? toBorderLines(model.card.border) : borderLines;
  const cardEdge = isLeft ? cardBorderLines.border?.left : isRight ? cardBorderLines.border?.right
    : isTop ? cardBorderLines.border?.top : cardBorderLines.border?.bottom;
  const cardBorderVars = `
    --ant-line-width: ${addPx(cardEdge?.width ?? 0)};
    --ant-color-border-secondary: ${cardEdge?.color ?? 'none'};
    --ant-line-type: ${cardEdge?.style ?? 'none'};
  `;

  const borderLinesContent: IBorderValue = {
    borderType: 'custom',
    border: {
      top: isTop ? { width: 0 } : borderLines.border?.top,
      right: isRight ? { width: 0 } : borderLines.border?.right,
      bottom: isBottom ? { width: 0 } : borderLines.border?.bottom,
      left: isLeft ? { width: 0 } : borderLines.border?.left,
    },
  };

  // Corners facing the content stay square; a radius from the card's Style or Active Card Style wins.
  const outerCorners = (corners: Corners): Corners | undefined => Object.keys(corners).length > 0
    ? {
      topLeft: isBottom || isRight ? 0 : corners.topLeft,
      topRight: isBottom || isLeft ? 0 : corners.topRight,
      bottomLeft: isTop || isRight ? 0 : corners.bottomLeft,
      bottomRight: isTop || isLeft ? 0 : corners.bottomRight,
    }
    : undefined;
  const cardCorners: Corners = { ...cornersFromBorder(model.card?.border ?? model.border), ...cornersFromStyle(cardStyleCss) };
  const activeOwnCorners = cornersFromStyle(activeCardStyleCss);
  const cardRadius = outerCorners(cardCorners);
  const activeCardRadius = Object.keys(activeOwnCorners).length > 0 ? outerCorners({ ...cardCorners, ...activeOwnCorners }) : undefined;
  // Card tabs get the radius from the corner rules, with the content-facing corners square; line tabs keep their own.
  const customCss = (style: CSSProperties | undefined): string => {
    if (tabType !== 'card') return cssPropertiesToString(style);
    const withoutRadius: CSSProperties = { ...style };
    RADIUS_PROPERTIES.forEach((property) => delete withoutRadius[property]);
    return cssPropertiesToString(withoutRadius);
  };
  const cardCustomCss = customCss(cardStyleCss);
  const activeCardCustomCss = customCss(activeCardStyleCss);

  const cardBackground = backgroundCss(model.card?.background);
  const activeMatchesContent = model.card?.activeMatchesContent === true;
  const contentBackground = backgroundCss(model.background);
  const activeLook = activeMatchesContent
    ? `
      ${fontStyles(model.font)}
      ${isDefined(model.font?.color) ? `--ant-tabs-item-selected-color: ${model.font.color} !important;` : ''}
      --ant-tabs-card-bg: ${contentBackground};
      --ant-color-bg-container: ${contentBackground};
      ${tabType === 'card' ? backgroundStyles(model.background) : ''}
    `
    : `--ant-color-bg-container: ${cardBackground};`;

  const shaTabContent = cx('sha-tab-content', css`
      &&&& {
        ${/* --ant-tabs-horizontal-margin: 0 !important;*/ ''}
        height: 100%;
        ${marginStyles(model.stylingBoxJson)}
        ${dimensionsStyles(model.dimensions)}

        /* Extra specificity beats antd's tab gutter rules. */
        > .ant-tabs-nav .ant-tabs-tab {
          ${tabType === 'card' ? cornerRadiusStyles(cardRadius) : ''}
          ${paddingStyles(model.card?.stylingBoxJson)}
          ${cardCustomCss}
        }

        > .ant-tabs-nav .ant-tabs-tab.ant-tabs-tab-active {
          ${tabType === 'card' ? cornerRadiusStyles(activeCardRadius) : ''}
          ${activeLook}
          ${activeCardCustomCss}
        }
      }

      .ant-tabs-body-holder {
          ${(isLeft && (model.shadow?.offsetX ?? 0) > 0) ||
          (isRight && (model.shadow?.offsetX ?? 0) < 0) ||
          (isTop && (model.shadow?.offsetY ?? 0) > 0) ||
          (isBottom && (model.shadow?.offsetY ?? 0) < 0)
            ? 'z-index: 1; /* to make shadow from tabs hidden */'
            : ''}
          ${/* --ant-tabs-card-bg: ${background};*/ ''}
          width: 100%;
          height: auto;
          ${borderLinesStyles(borderLinesContent)}
          ${backgroundStyles(model.background)}
          ${borderRadiusStyles(borderRadius)}
          ${shadowStyles(model.shadow)}
          ${paddingStyles(model.stylingBoxJson)}
          ${cssPropertiesToString(model.styleCss)}

          .ant-tabs-body {
              height: 100%;
              width: 100%;
              overflow: auto;
              scrollbar-width: thin;

              &::-webkit-scrollbar { 
                  width: 8px;
                  background-color: transparent;
              }
          }
      }

      .ant-tabs-nav {
          margin: 0;
          --ant-tabs-ink-bar-color: ${isNullOrWhiteSpace(model.tabLineColor) ? token.colorPrimary : model.tabLineColor} !important;

          .ant-tabs-nav-wrap {
              overflow: visible; /* to make shadow visible */

              .ant-tabs-tab {
                  --ant-tabs-card-bg: ${cardBackground};
                  ${isDefined(model.card?.font?.color) ? `--ant-tabs-item-hover-color: ${model.card.font.color} !important;` : ''}
                  ${isDefined(model.card?.font?.color) ? `--ant-tabs-item-active-color: ${model.card.font.color} !important;` : ''}
                  ${isDefined(model.card?.font?.color) ? `--ant-tabs-item-selected-color: ${model.card.font.color} !important;` : ''}
                  ${cardBorderVars}

                  ${fontStyles(model.card?.font)}
                  ${dimensionsStyles(model.card?.dimensions)}
                  ${tabType === 'card' ? backgroundStyles(model.card?.background) : ''}
                  ${tabType === 'card' ? shadowStyles(model.shadow) : ''}

                  .ant-tabs-tab-btn {
                      width: 100%;
                  }
              }

              .ant-tabs-tab.ant-tabs-tab-active {
                  ${isLeft ? 'border-right-width: 0px;' : ''}
                  ${isRight ? 'border-left-width: 0px;' : ''}
                  ${isTop ? 'border-bottom-width: 0px;' : ''}
                  ${isBottom ? 'border-top-width: 0px;' : ''}

                  --primary-color: ${token.colorPrimary} !important;
                  z-index: 2;
              }

              .ant-tabs-tab.ant-tabs-tab-disabled {
                color: ${token.colorTextDisabled};
                cursor: not-allowed;
              }                  
          }
      }

      .ant-tabs-nav::before {
          content: '';
          ${isLeft ? `border-right: ${borderCss(borderLines.border?.left)};` : ''}
          ${isRight ? `border-left: ${borderCss(borderLines.border?.right)};` : ''}
          ${isTop ? `border-bottom: ${borderCss(borderLines.border?.top)};` : ''}
          ${isBottom ? `border-top: ${borderCss(borderLines.border?.bottom)};` : ''}
          
          ${isLeft || isRight ? `
            height: 100%;
            position: absolute;
            top: 0;
            ${isLeft ? `right: 0;` : `left: 0;`}
            ` : ''}
      }
  `,
  );

  return {
    shaTabContent,
  };
});
