import { createStyles, sheshaStyles } from '@/styles';
import { ICollapsiblePanelProps } from '..';
import { isDefined, isNullOrWhiteSpace } from '@/utils';
import { backgroundStyles, borderCss, borderLinesStyles, borderSideOf, borderRadiusStyles, dimensionsStyles, fontStyles, marginStyles, paddingStyles, paddingValue, shadowStyles } from '@/designer-components/_common/styles/utils';
import { StyleBoxValue } from '@/providers';
import { getFullSizeComponentDimensions } from '@/components/formDesigner/utils/stylingUtils';

/** Is value defined and greater than 0 */
const isG0 = (value: string | number | undefined): boolean => isDefined(value) && parseFloat(String(value)) > 0;

const defaultHeaderPadding: StyleBoxValue = { _type: 'styleBox', paddingBottom: 8, paddingTop: 8, paddingLeft: 16, paddingRight: 16 };
const defaultPadding: StyleBoxValue = { _type: 'styleBox', paddingBottom: 16, paddingTop: 16, paddingLeft: 16, paddingRight: 16 };
const defaultMargin: StyleBoxValue = { _type: 'styleBox', marginBottom: 5 };

export const shaHeaderComponentsContainer = "sha-header-components-container";

export const useStyles = createStyles(({ css, cx, token, prefixCls }, model: ICollapsiblePanelProps) => {
  const noContentPadding = "no-content-padding";
  const hideWhenEmpty = "hide-empty";

  const hasBorder = (['top', 'right', 'bottom', 'left'] as const).some((side) => isG0(borderSideOf(model.border, side)?.width));

  const dimensions = dimensionsStyles(getFullSizeComponentDimensions(model.dimensions));
  const padding = paddingStyles(model.stylingBoxJson ?? defaultPadding);

  const headerDimensions = dimensionsStyles({ ...model.headerStyles?.dimensions, width: undefined, minWidth: undefined, maxWidth: undefined });
  const headerPadding = paddingStyles(model.headerStyles?.stylingBoxJson ?? defaultHeaderPadding);

  // A ghost panel draws no frame: its header shows only a bottom line - the configured bottom border, or
  // the primary-colour accent when none is configured. Every other configured border line is ignored.
  const headerBorder = model.headerStyles?.border;
  const headerBottomBorder = headerBorder?.borderType !== 'all' ? headerBorder?.border?.bottom : undefined;
  const ghostHeaderBottomBorder = isDefined(headerBottomBorder) ? borderCss(headerBottomBorder) : `2px solid ${token.colorPrimary}`;

  // Only override antd's corner radii when a radius is configured; otherwise the undefined corners
  // are emitted as 0 !important and square off antd's rounded bottom corners.
  const hasRadius = isDefined(model.border?.radius);

  const collapsedBorderRadius = !hasRadius ? '' : borderRadiusStyles({
    ...model.border,
    radiusType: 'custom',
    radius: {
      topLeft: model.border?.radius?.topLeft ?? model.border?.radius?.all,
      topRight: model.border?.radius?.topRight ?? model.border?.radius?.all,
      bottomRight: model.border?.radius?.topRight ?? model.border?.radius?.all,
      bottomLeft: model.border?.radius?.topLeft ?? model.border?.radius?.all,
    },
  }, true);

  const shaCollapsiblePanel = cx("ant-collapse-component", css`
    &.${hideWhenEmpty}:not(:has(.ant-collapse-body .sha-component)):not(:has(.${prefixCls}-collapse-content-box .sha-component)):not(:has(.ant-collapse-body .ant-form-item)) {
      display: none;
    }
    --primary-color: ${token.colorPrimary};
    --ant-line-width: ${hasBorder ? '0px' : '1px'} !important;
    --ant-collapse-header-bg: transparent !important;

    ${dimensions}
    ${marginStyles(model.stylingBoxJson ?? defaultMargin)}

    > .ant-collapse-item {
      display: flex;
      flex-direction: column;
      height: 100%;
      ${collapsedBorderRadius}
    }

    > .ant-collapse-item.ant-collapse-item-active {
      ${shadowStyles(model.shadow)}
      ${borderRadiusStyles(model.border, true)}
    }
   
    > .ant-collapse-item > .ant-collapse-panel, > .ant-collapse-item > .ant-collapse-content {
      flex: 1;
      ${backgroundStyles(model.background)}
      ${padding}
      position: relative;
      ${model.ghost === true ? '' : borderLinesStyles(model.border)}
      ${!hasRadius ? '' : borderRadiusStyles({
        ...model.border,
        radiusType: 'custom',
        radius: { topLeft: 0, topRight: 0, bottomRight: model.border?.radius?.bottomRight ?? model.border?.radius?.all, bottomLeft: model.border?.radius?.bottomLeft ?? model.border?.radius?.all },
      }, true)}
      overflow: auto;
      ${sheshaStyles.thinScrollbars}

      /* antd 6 renders the body (with its own 12px 16px padding) inside the panel; the panel padding above is the only inset. */
      > .ant-collapse-body {
        --ant-collapse-content-padding: 0px !important;
        padding: 0px !important;
        width: 100%;
        height: 100%;
        overflow: ${'auto' /* typeof overflow === 'object' ? (overflow.overflow ?? 'auto') : 'auto'*/};
      }
    }

    > .ant-collapse-item > .ant-collapse-header {
      ${'' /* headerRest as CSSObject*/}
      position: relative;
      width: 100%;
      visibility: ${model.hideCollapseContent === true ? 'hidden' : 'visible'};
      ${backgroundStyles(model.headerStyles?.background ?? { type: 'color', color: 'transparent' })}
      ${headerDimensions}
      ${headerPadding}
      ${model.ghost === true ? '' : borderLinesStyles(model.headerStyles?.border)}
      ${model.accentStyle === true ? 'border-top: 3px solid var(--primary-color);' : ''}
      align-items: center !important;
      ${collapsedBorderRadius} 

      /* The header's font, inherited by the title (a header title component, see designer-components/headerTitle).
         antd 6 renders the header content in -collapse-title (-collapse-header-text before). */
      .ant-collapse-header-text, .ant-collapse-title {
        ${fontStyles(model.headerStyles?.font)}
        align-self: center;
      }

      .ant-collapse-title {
        flex: 1;
        overflow: auto;
        height: 100%;

        > .${shaHeaderComponentsContainer} {
         display: flex;
         align-items: center;
         width: 100%;
          > .sha-drop-hint {
            height: 100% !important;
          }
          > .sha-components-container-inner {
            width: 100%;
          }
        }
      }

      .ant-collapse-extra {
        align-self: center;
      }

      .ant-collapse-expand-icon {
        align-self: center;
        margin-right: 8px;
      }
    }

    > .ant-collapse-item.ant-collapse-item-active > .ant-collapse-header {
      ${model.ghost === true || model.isSimpleDesign === true || !hasRadius ? '' : borderRadiusStyles({
        ...model.border,
        radiusType: 'custom',
        radius: { topLeft: model.border?.radius?.topLeft ?? model.border?.radius?.all, topRight: model.border?.radius?.topRight ?? model.border?.radius?.all, bottomRight: 0, bottomLeft: 0 },
      }, true)}
    }


    &.${prefixCls}-collapse-ghost {
      > .ant-collapse-item {
        > .ant-collapse-header {
          --ant-collapse-header-padding: 5px 0px !important;
          border-radius: 0 !important;
          border: none;
          border-bottom: ${ghostHeaderBottomBorder};
          ${model.accentStyle === true ? 'border-top: 3px solid var(--primary-color);' : ''}
          font-weight: ${isDefined(model.headerStyles?.font?.weight) ? model.headerStyles.font.weight : '500'};
        }

        > .ant-collapse-content {
          border: none;

          /* A ghost panel draws no frame of its own, so the default 16px content inset only indents its
             settings relative to the ones outside it - the reason properties under Format / Validations
             sat further in than the rest of the panel. Only apply an inset the configurer asked for. */
          ${isDefined(model.stylingBoxJson) ? '' : 'padding-inline: 0;'}

        }
      }
    }
  `);

  const headerPaddingValue = paddingValue(model.headerStyles?.stylingBoxJson ?? defaultHeaderPadding);

  const shaSimpleDesign = cx(css`
    --primary-color: ${token.colorPrimary};
    ${marginStyles(model.stylingBoxJson ?? defaultMargin)}

    > .ant-collapse-item > .ant-collapse-header .ant-collapse-title {
      ${fontStyles(model.headerStyles?.font)}
    }

    &.${prefixCls}-collapse-ghost {
      > .ant-collapse-item > .ant-collapse-header {
        --ant-collapse-header-padding: ${isNullOrWhiteSpace(headerPaddingValue) ? '12px 16px' : headerPaddingValue} !important;
        padding: ${isNullOrWhiteSpace(headerPaddingValue) ? '12px 16px' : headerPaddingValue} !important;
        font-size: 14px;
      }
    }

    > .ant-collapse-item > .${prefixCls}-collapse-content-box {
      padding: 5px 0;
      ${dimensions}
      height: max-content;
      overflow: ${'auto' /* typeof overflow === 'object' ? (overflow.overflow ?? 'auto') : 'auto'*/};
      ${padding}
    }

    > .ant-collapse-item > .ant-collapse-header {
      visibility: ${model.hideCollapseContent === true ? 'hidden' : 'visible'};
      ${model.accentStyle === true ? 'border-top: 3px solid var(--primary-color);' : ''}
      font-size: 14px;
      ${headerDimensions}
      ${'' /* width: ${width};
      min-width: ${minWidth};
      max-width: ${maxWidth};
      */}
    }
  `);

  return {
    shaCollapsiblePanel,
    noContentPadding,
    hideWhenEmpty,
    shaSimpleDesign,
  };
});
