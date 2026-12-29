import { createStyles, SerializedStyles } from 'antd-style';
import { getBorderStyle } from '@/designer-components/_settings/utils/border/utils';
import { getShadowStyle } from '@/designer-components/_settings/utils/shadow/utils';
import { TableStyleProps } from '../interfaces';
import { firstNotEmpty, isDefined, isNotEmpty, isNotNullOrWhiteSpace, isNullOrWhiteSpace } from '@/utils/nullables';

const tableClassNames = {
  shaTable: 'sha-table',
  thead: 'thead',
  tbody: 'tbody',
  tr: 'tr',
  th: 'th',
  td: 'td',
  trHead: 'tr-head',
  trBody: 'tr-body',
  shaCrudCell: 'sha-crud-cell',
  shaActionCell: 'sha-action-cell',
  shaNewRow: 'sha-new-row',
  trBodyGhost: 'tr-body-ghost',
  trOdd: 'tr-odd',
  sortedAsc: 'sorted-asc',
  sortedDesc: 'sorted-desc',
  fixedColumn: 'fixed-column',
  relativeColumn: 'relative-column',
  boxShadowLeft: 'box-shadow-left',
  boxShadowRight: 'box-shadow-right',
  trSelected: 'sha-tr-selected',
  shaTableEmpty: 'sha-table-empty',
  shaSortable: 'sha-sortable',
  shaDragging: 'sha-dragging',
  shaTooltipIcon: 'sha-tooltip-icon',
  shaCellParent: 'sha-cell-parent',
  shaCellParentFW: 'sha-cell-parent-fw', // Full width cell parent, used for cells that should take full width of the row,
  shaSpanCenterVertically: 'sha-span-center-vertically',
};
const tableStyles = {
  styles: tableClassNames,
};

export const useStyles = (): typeof tableStyles => {
  return tableStyles;
};

type StylesArgs = TableStyleProps & {
  freezeHeaders?: boolean | undefined;
};

export const useMainStyles = createStyles(({ css, cx, token, prefixCls, iconPrefixCls }, {
  rowBackgroundColor,
  rowAlternateBackgroundColor,
  rowHoverBackgroundColor,
  rowSelectedBackgroundColor,
  border,
  dimensions,
  backgroundColor,
  headerFontFamily,
  headerFontSize,
  headerFontWeight,
  headerBackgroundColor,
  headerTextColor,
  headerTextAlign,
  bodyTextAlign,
  rowHeight,
  rowPadding,
  rowBorder,
  rowBorderStyle,
  boxShadow,
  sortableIndicatorColor,
  striped: _striped,
  cellBorderColor,
  cellBorders,
  headerBorder,
  cellBorder,
  headerShadow,
  rowShadow,
  rowDividers,
  bodyFontFamily,
  bodyFontSize,
  bodyFontWeight,
  bodyFontColor,
  freezeHeaders,
  actionIconSize,
  actionIconColor,
}: StylesArgs) => {
  const {
    shaTable,
    thead,
    tbody,
    tr,
    th,
    td,
    trHead,
    trBody,
    shaCrudCell,
    shaActionCell,
    shaNewRow,
    trBodyGhost,
    trOdd,
    sortedAsc,
    fixedColumn,
    relativeColumn,
    boxShadowRight,
    boxShadowLeft,
    sortedDesc,
    trSelected,
    shaTableEmpty,
    shaSortable,
    shaDragging,
    shaTooltipIcon,
    shaCellParent,
    shaCellParentFW,
    shaSpanCenterVertically,
  } = tableClassNames;

  const borderStyles = getBorderStyle((border ?? (({}))), {});
  const headerBorderStyles = getBorderStyle((headerBorder ?? (({}))), {});
  const cellBorderStyles = getBorderStyle((cellBorder ?? (({}))), {});
  const headerShadowStyles = getShadowStyle(headerShadow);
  const rowShadowStyles = getShadowStyle(rowShadow);

  const effectivePadding = rowPadding;
  const actionIconSizeStyle = isNotEmpty(actionIconSize) ? actionIconSize : isNotEmpty(bodyFontSize) ? bodyFontSize : '16px';

  const hasBorderRadius = (isDefined(border?.radius) && ((
    (isNotEmpty(border.radius.all) && parseFloat(String(border.radius.all)) !== 0) ||
    (isNotEmpty(border.radius.topLeft) && parseFloat(String(border.radius.topLeft)) !== 0) ||
    (isNotEmpty(border.radius.topRight) && parseFloat(String(border.radius.topRight)) !== 0) ||
    (isNotEmpty(border.radius.bottomLeft) && parseFloat(String(border.radius.bottomLeft)) !== 0) ||
    (isNotEmpty(border.radius.bottomRight) && parseFloat(String(border.radius.bottomRight)) !== 0)
  )));

  // var(--ant-primary-3)
  const hoverableRow = rowHoverBackgroundColor !== undefined ? `
        &:not(.${trSelected}) {
            background: ${isNullOrWhiteSpace(rowHoverBackgroundColor) ? token.colorPrimaryBgHover : rowHoverBackgroundColor} !important;
        }
    ` : '';

  const groupBorder = '1px solid lightgray';
  const nestedPaddings = (indexStart: number, index: number): SerializedStyles | null => {
    return indexStart < index
      ? css`
          &.sha-group-level-${indexStart} {
            > .${prefixCls}-collapse-item {
              > .${prefixCls}-collapse-header {
                margin-left: ${indexStart * 15}px;
                border-bottom: ${groupBorder};
                border-radius: unset;

                ${indexStart > 0 ? `border-left: ${groupBorder};` : ''}
                ${indexStart === 0 ? `border-top: ${groupBorder};` : ''}
              }
            }
          }
          ${nestedPaddings(indexStart + 1, index)}
        `
      : null;
  };


  // .sha-react-table
  const shaReactTable = cx(
    'sha-react-table',
    css`
      /* 
       * Use max-content to expand with table columns, while allowing horizontal scroll
       * when content exceeds parent container width (via overflow-x on parent)
       */
      display: inline-block;
      width: calc(100% - 16px);
      /* These styles are required for a horizontaly scrollable table overflow */
      /* IMPORTANT: freezeHeaders requires overflow: auto for position: sticky to work */
      overflow-y: ${freezeHeaders === true ? 'auto' : (isNotNullOrWhiteSpace(boxShadow) ? 'visible' : 'auto')};
      ${isNotNullOrWhiteSpace(boxShadow) && freezeHeaders !== true ? `
        /* Apply box shadow to container */
        box-shadow: ${boxShadow};
        /* Add margin to create space for shadow without affecting table width */
        margin: 8px;
        /* Remove margin from parent to compensate */
        position: relative;
      ` : ''}
      ${isNotNullOrWhiteSpace(boxShadow) && freezeHeaders === true ? `
        /* When both boxShadow and freezeHeaders are enabled, apply shadow differently */
        /* to avoid breaking sticky positioning */
        box-shadow: ${boxShadow};
        margin: 8px;
        position: relative;
      ` : ''}


      ${isNotEmpty(dimensions?.height) ? `height: ${dimensions.height};` : ''}
      ${isNotEmpty(dimensions?.minHeight) ? `min-height: ${dimensions.minHeight};` : ''}
      ${isNotEmpty(dimensions?.maxHeight) ? `max-height: ${dimensions.maxHeight};` : ''}

      .${shaSpanCenterVertically} {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 100%;
      }
      .anticon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        vertical-align: middle;
      }

      .${shaTable} {
        border-spacing: 0;
        display: inline-block;
        min-width: 100%;
        box-sizing: border-box;
        
        /* Background applied to table ensures it covers all rows when scrolling with freezeHeaders */
        ${isNotNullOrWhiteSpace(backgroundColor) ? `background: ${backgroundColor};` : 'background: white;'}

        /* Apply border styles to the inner table */
        ${Object.entries(borderStyles).map(([key, value]) => {
          // Convert camelCase CSS properties to kebab-case
          const cssKey = key.replace(/([A-Z])/g, '-$1').toLowerCase();
          return `${cssKey}: ${value};`;
        }).join('\n')}

        /* When border-radius is present, clip content but not shadows */
        /* Only apply to tables without fixed columns since overflow affects position:sticky */
        &:not(:has(.${fixedColumn})) {
          ${hasBorderRadius ? `
            border-radius: inherit;
            > .${thead}, > .${tbody} {
              overflow: hidden;
            }
          ` : ''}
        }

        .${thead} {
          /* These styles are required for a scrollable body to align with the header properly */
          overflow-y: auto;
          overflow-x: hidden;
        }
        .${tbody} {
          overflow-x: hidden;
          background: transparent;

          > .${shaSortable}:not(.${shaDragging}) {
            .${tr}.${trBody}:hover {
              ${hoverableRow}
            }
          }

          > .${tr}.${trBody}:hover {
            ${hoverableRow}
          }

          .${shaTableEmpty} {
            display: flex;
            height: 250px;
            justify-content: center;
            align-items: center;
          }

          .${prefixCls}-collapse {
            border: none;

            .${prefixCls}-collapse-item {
              border: none;

              .${prefixCls}-collapse-header {
                padding-top: unset !important;
                padding-bottom: unset !important;
                font-weight: normal;
                font-size: 14px;
                min-height: 30px;
                display: flex !important;
                align-items: center !important;
              }

              .${prefixCls}-collapse-content {
                .${prefixCls}-collapse-content-box {
                  padding: unset;

                  div.tr.tr-body:last-child {
                    border-bottom: ${groupBorder};
                  }
                }
              }
            }

            ${nestedPaddings(0, 9)}
          }
        }
        .${tr} {
          &.${trHead} {
            box-shadow: 0 2px 15px 0 rgb(0 0 0 / 15%);
            ${isNotNullOrWhiteSpace(headerBackgroundColor) ? `background-color: ${headerBackgroundColor} !important;` : `background-color: ${backgroundColor} !important;`}
            ${isNotNullOrWhiteSpace(headerFontFamily) ? `font-family: ${headerFontFamily};` : ''}
            ${isNotNullOrWhiteSpace(headerFontSize) ? `font-size: ${headerFontSize};` : ''}
            ${isNotNullOrWhiteSpace(headerFontWeight) ? `font-weight: ${headerFontWeight} !important;` : ''}
            ${isNotNullOrWhiteSpace(headerTextColor) ? `color: ${headerTextColor};` : 'color: #000000ff !important;'}
            ${Object.entries(headerBorderStyles).map(([key, value]) => `${key.replace(/([A-Z])/g, '-$1').toLowerCase()}: ${value};`).join(' ')}
            ${Object.entries(headerShadowStyles).map(([key, value]) => `${key.replace(/([A-Z])/g, '-$1').toLowerCase()}: ${value};`).join(' ')}

            /* Apply text alignment to header cells */
            .${th} {
              ${isNotNullOrWhiteSpace(headerTextAlign) ? `text-align: ${headerTextAlign} !important;` : ''}

              /* Map headerTextAlign to justify-content for flex containers */
              ${headerTextAlign === 'left' ? 'justify-content: flex-start !important;' : ''}
              ${headerTextAlign === 'right' ? 'justify-content: flex-end !important;' : ''}
              ${headerTextAlign === 'center' ? 'justify-content: center !important;' : ''}
              ${headerTextAlign === 'justify' ? 'justify-content: space-between !important;' : ''}
            }

            /* Apply header background to relative columns within headers */
            .${relativeColumn} {
              ${isNotNullOrWhiteSpace(headerBackgroundColor) ? `background-color: ${headerBackgroundColor} !important;` : `background-color: ${backgroundColor} !important;`}
            }
          }

          &.${trBody} {
            ${isNotNullOrWhiteSpace(rowHeight) ? `height: ${rowHeight};` : 'height: auto;'}
            /* Row must be positioned and use flex for separators to work */
            position: relative;
            display: flex;
            align-items: stretch;
            ${(() => {
              // Prefer rowBorderStyle over rowBorder for full border control
              if (isDefined(rowBorderStyle)) {
                const borderStyles = getBorderStyle(rowBorderStyle, {});
                return Object.entries(borderStyles)
                  .map(([key, value]) => `${key.replace(/([A-Z])/g, '-$1').toLowerCase()}: ${value};`)
                  .join(' ');
              }
              return isNotNullOrWhiteSpace(rowBorder) ? `border: ${rowBorder};` : '';
            })()}
            ${isNotNullOrWhiteSpace(rowBackgroundColor) ? `background: ${rowBackgroundColor} !important;` : 'background: transparent !important;'}
            ${Object.entries(rowShadowStyles).map(([key, value]) => `${key.replace(/([A-Z])/g, '-$1').toLowerCase()}: ${value};`).join(' ')}
            ${rowDividers === true ? `border-bottom: 1px solid ${token.colorBorderSecondary};` : 'border-bottom: none;'}

            /* Apply text alignment and font styles to body cells */
            .${td} {
              ${isNotNullOrWhiteSpace(bodyTextAlign) ? `text-align: ${bodyTextAlign} !important;` : ''}
              ${isNotNullOrWhiteSpace(bodyFontFamily) ? `font-family: ${bodyFontFamily} !important;` : ''}
              ${isNotNullOrWhiteSpace(bodyFontSize) ? `font-size: ${bodyFontSize};` : ''}
              ${isNotEmpty(bodyFontWeight) ? `font-weight: ${bodyFontWeight};` : ''}
              ${isNotNullOrWhiteSpace(bodyFontColor) ? `color: ${bodyFontColor};` : ''}
            }

            /* Apply body font styles to custom component wrappers */
            .sha-data-cell,
            .sha-form-cell {
              ${isNotNullOrWhiteSpace(bodyFontFamily) ? `font-family: ${bodyFontFamily} !important;` : ''}
              ${isNotNullOrWhiteSpace(bodyFontSize) ? `font-size: ${bodyFontSize} !important;` : ''}
              ${isNotEmpty(bodyFontWeight) ? `font-weight: ${bodyFontWeight} !important;` : ''}
              ${isNotNullOrWhiteSpace(bodyFontColor) ? `color: ${bodyFontColor} !important;` : ''}
              ${isNotNullOrWhiteSpace(bodyTextAlign) ? `text-align: ${bodyTextAlign} !important;` : ''}
            }

            /* Apply body font styles to form component content */
            .sha-form-cell .ant-form-item-control-input-content {
              ${isNotNullOrWhiteSpace(bodyFontFamily) ? `font-family: ${bodyFontFamily} !important;` : ''}
              ${isNotNullOrWhiteSpace(bodyFontSize) ? `font-size: ${bodyFontSize} !important;` : ''}
              ${isNotEmpty(bodyFontWeight) ? `font-weight: ${bodyFontWeight} !important;` : ''}
              ${isNotNullOrWhiteSpace(bodyFontColor) ? `color: ${bodyFontColor} !important;` : ''}
              ${isNotNullOrWhiteSpace(bodyTextAlign) ? `text-align: ${bodyTextAlign} !important;` : ''}
            }

            /* Override Ant Design component defaults with table body font styles */
            .ant-select-selection-item,
            .ant-select-selection-placeholder,
            .ant-input,
            .ant-input-number-input,
            .ant-picker-input > input,
            .sha-data-cell input,
            .sha-data-cell .ant-select-selection-search-input {
              ${isNotNullOrWhiteSpace(bodyFontFamily) ? `font-family: ${bodyFontFamily} !important;` : ''}
              ${isNotNullOrWhiteSpace(bodyFontSize) ? `font-size: ${bodyFontSize} !important;` : ''}
              ${isNotEmpty(bodyFontWeight) ? `font-weight: ${bodyFontWeight} !important;` : ''}
              ${isNotNullOrWhiteSpace(bodyFontColor) ? `color: ${bodyFontColor} !important;` : ''}
              ${isNotNullOrWhiteSpace(bodyTextAlign) ? `text-align: ${bodyTextAlign} !important;` : ''}
            }

            /* Apply to autocomplete and entity reference components */
            .sha-autocomplete-raw-value,
            .sha-entity-reference-display-name {
              ${isNotNullOrWhiteSpace(bodyFontFamily) ? `font-family: ${bodyFontFamily} !important;` : ''}
              ${isNotNullOrWhiteSpace(bodyFontSize) ? `font-size: ${bodyFontSize} !important;` : ''}
              ${isNotEmpty(bodyFontWeight) ? `font-weight: ${bodyFontWeight} !important;` : ''}
              ${isNotNullOrWhiteSpace(bodyFontColor) ? `color: ${bodyFontColor} !important;` : ''}
              ${isNotNullOrWhiteSpace(bodyTextAlign) ? `text-align: ${bodyTextAlign} !important;` : ''}
            }

            /* Apply to readonly display components */
            .read-only-display-form-item,
            .read-only-display-form-item div {
              ${isNotNullOrWhiteSpace(bodyFontFamily) ? `font-family: ${bodyFontFamily} !important;` : ''}
              ${isNotNullOrWhiteSpace(bodyFontSize) ? `font-size: ${bodyFontSize} !important;` : ''}
              ${isNotEmpty(bodyFontWeight) ? `font-weight: ${bodyFontWeight} !important;` : ''}
              ${isNotNullOrWhiteSpace(bodyFontColor) ? `color: ${bodyFontColor} !important;` : ''}
              ${isNotNullOrWhiteSpace(bodyTextAlign) ? `text-align: ${bodyTextAlign} !important;` : ''}
            }

            /* Apply to text field components */
            .sha-input {
              ${isNotNullOrWhiteSpace(bodyFontFamily) ? `font-family: ${bodyFontFamily} !important;` : ''}
              ${isNotNullOrWhiteSpace(bodyFontSize) ? `font-size: ${bodyFontSize} !important;` : ''}
              ${isNotEmpty(bodyFontWeight) ? `font-weight: ${bodyFontWeight} !important;` : ''}
              ${isNotNullOrWhiteSpace(bodyFontColor) ? `color: ${bodyFontColor} !important;` : ''}
              ${isNotNullOrWhiteSpace(bodyTextAlign) ? `text-align: ${bodyTextAlign} !important;` : ''}
              input {
                ${isNotNullOrWhiteSpace(bodyFontFamily) ? `font-family: ${bodyFontFamily} !important;` : ''}
                ${isNotNullOrWhiteSpace(bodyFontSize) ? `font-size: ${bodyFontSize} !important;` : ''}
                ${isNotEmpty(bodyFontWeight) ? `font-weight: ${bodyFontWeight} !important;` : ''}
                ${isNotNullOrWhiteSpace(bodyFontColor) ? `color: ${bodyFontColor} !important;` : ''}
                ${isNotNullOrWhiteSpace(bodyTextAlign) ? `text-align: ${bodyTextAlign} !important;` : ''}

              }
            }

            /* Make dropdowns transparent to inherit row background by default */
            /* Can be overridden by component-level appearance settings */
            .ant-select-selector,
            .ant-input,
            .ant-picker,
            .ant-input-number-input-wrap,
            .ant-input-number {
              background: transparent;
              background-color: transparent;
            }
          }

          .${td} {
            vertical-align: middle;
            ${cellBorders === true && isNotNullOrWhiteSpace(cellBorderColor) ? `border: 1px solid ${cellBorderColor};` : ''}
            ${Object.entries(cellBorderStyles).map(([key, value]) => `${key.replace(/([A-Z])/g, '-$1').toLowerCase()}: ${value};`).join(' ')}

            /* Action icons styling for all table cells */
            .sha-link {
              /* Always center icons regardless of cell text-align */
              display: inline-flex;
              align-items: center;
              justify-content: center;
              width: 100%;

              .${iconPrefixCls} {
                font-size: ${actionIconSizeStyle};
                width: ${actionIconSizeStyle};
                height: ${actionIconSizeStyle};
                min-width: ${actionIconSizeStyle};
                min-height: ${actionIconSizeStyle};
                ${isNotNullOrWhiteSpace(actionIconColor) ? `color: ${actionIconColor};` : ''}
              }
            }
          }

          .${th} {
            vertical-align: middle;
            ${isNotNullOrWhiteSpace(headerTextAlign) ? `text-align: ${headerTextAlign};` : ''}
          }

          .${shaCrudCell} {
            display: flex;
            width: 100%;
            min-height: 22px;
            height: 100%;
            justify-content: center;
            align-items: center;
            ${isNotNullOrWhiteSpace(bodyFontFamily) ? `font-family: ${bodyFontFamily};` : ''}
            ${isNotNullOrWhiteSpace(bodyFontSize) ? `font-size: ${bodyFontSize};` : ''}
            ${isNotEmpty(bodyFontWeight) ? `font-weight: ${bodyFontWeight};` : ''}
            ${isNotNullOrWhiteSpace(bodyFontColor) ? `color: ${bodyFontColor};` : ''}

            .sha-link {
              border: none;
              padding: 0 5px;
              width: auto;
              height: auto;

              .${iconPrefixCls} {
                font-size: ${actionIconSizeStyle};
                width: ${actionIconSizeStyle};
                height: ${actionIconSizeStyle};
                min-width: ${actionIconSizeStyle};
                min-height: ${actionIconSizeStyle};
                ${isNotNullOrWhiteSpace(actionIconColor) ? `color: ${actionIconColor};` : ''}
                display: inline-flex;
                align-items: center;
                justify-content: center;
              }
            }
            .sha-action-button {
              display: flex;
              width: auto;
              justify-content: center;
              align-items: center;

              .${iconPrefixCls} {
                font-size: ${actionIconSizeStyle};
                width: ${actionIconSizeStyle};
                height: ${actionIconSizeStyle};
                min-width: ${actionIconSizeStyle};
                min-height: ${actionIconSizeStyle};
                ${isNotNullOrWhiteSpace(actionIconColor) ? `color: ${actionIconColor};` : ''}
                display: inline-flex;
                align-items: center;
                justify-content: center;
              }
            }
          }

          &.${shaNewRow} {
            display: flex;
            justify-content: center;
            align-items: center;
            height: -webkit-fill-available !important;
            border-top: 0.5px solid rgb(220, 220, 220) !important;
            border-bottom: 0.5px solid rgb(218, 218, 218) !important;
            
            .${shaCrudCell} {
              height: -webkit-fill-available !important;

              .sha-link {
                .${iconPrefixCls} {
                  font-size: 18px;
                  width: 18px;
                  min-width: 18px;
                }
              }
            }
          }

          &.${trBodyGhost} {
            border: 1px dashed ${token.colorPrimary};
            border-radius: 2px;
            opacity: 0.7;
          }

          &.${trOdd} {
            background: ${firstNotEmpty(rowAlternateBackgroundColor, rowBackgroundColor) ?? 'transparent'} !important;

            /* Make dropdowns transparent to inherit row background by default */
            /* Can be overridden by component-level appearance settings */
            .ant-select-selector,
            .ant-input,
            .ant-picker,
            .ant-input-number-input-wrap,
            .ant-input-number {
              background: transparent;
              background-color: transparent;
            }
          }

          &.${trSelected} {
            .sha-link {
              color: white;
            }
            background: ${isNullOrWhiteSpace(rowSelectedBackgroundColor) ? token.colorPrimary : rowSelectedBackgroundColor} !important;
            color: white;

            .ant-form-item-control-input-content, button, a {
                    color: white;
              }

            .sha-form-cell{
              .ant-form-item-control-input-content, a, button {
                  color: white;
              }

              .sha-stored-files-renderer, .ant-upload-list {
                  color: white;
              }

            }

            .sha-data-cell {
              color: white;
            }

            /* Remove white background from dropdowns in selected rows */
            .ant-select-selector,
            .ant-input,
            .ant-picker,
            .ant-input-number-input-wrap,
            .ant-input-number {
              background: transparent !important;
              background-color: transparent !important;
            }

            /* Ensure all form component text is white in selected rows */
            .ant-select-selection-item,
            .ant-select-selection-placeholder,
            .ant-input,
            .ant-input-number-input,
            .ant-picker-input > input,
            .sha-data-cell input,
            .sha-data-cell .ant-select-selection-search-input {
              color: white !important;
            }

            /* Ensure autocomplete text is white */
            .sha-autocomplete-raw-value,
            .sha-entity-reference-display-name {
              color: white !important;
            }

            /* Ensure readonly display components show white text */
            .read-only-display-form-item,
            .read-only-display-form-item div {
              color: white !important;
            }

            /* Ensure sha-input components (textfield) show white text */
            .sha-input {
              color: white !important;

              input {
                color: white !important;
              }
            }
          }

          /* Ensure selected row styling always takes priority over striped rows */
          &.${trOdd}.${trSelected} {
            background: ${isNullOrWhiteSpace(rowSelectedBackgroundColor) ? token.colorPrimary : rowSelectedBackgroundColor} !important;
            color: white;
          }

          .${prefixCls}-form-item {
            .${prefixCls}-form-item-row {
              .${prefixCls}-form-item-control {
                .${prefixCls}-form-item-control-input {
                  min-height: unset;

                  .${prefixCls}-btn.entity-reference-btn {
                    line-height: unset;
                    height: unset;
                  }
                }
              }
            }
          }

          .${shaCellParent} {
              min-width: 100%;
              overflow: hidden;
              white-space: nowrap;
              text-overflow: ellipsis;
              cursor: auto;

              /* content must stay inside the cell: overflow/z-index escapes here paint over
                 neighbouring cells and swallow their clicks (e.g. the row drag handle) */
              & .ant-form-item-control-input {
                width: 100% !important;
              }

              /* Override vertical alignment for form controls in table cells */
              & .ant-select,
              & .ant-input,
              & .ant-input-number,
              & .ant-picker {
                vertical-align: middle !important;
              }
          }

          .${shaCellParentFW} {
              min-width: 100%;
              overflow: hidden;
              & .ant-form-item-control-input {
                width: 100% !important;
              }
              
              /* Override vertical alignment for form controls in table cells */
              & .ant-select,
              & .ant-input,
              & .ant-input-number,
              & .ant-picker {
                vertical-align: middle !important;
              }
          }

        }
        .${shaTooltipIcon} {
          color: darkgray !important;
          margin-left: 5px;
          margin-right: 5px;
        }
        .${th} {
          ${isNotNullOrWhiteSpace(headerBackgroundColor) ? `background-color: ${headerBackgroundColor} !important;` : ''}
          ${isNotNullOrWhiteSpace(headerFontFamily) ? `font-family: ${headerFontFamily};` : ''}
          ${isNotNullOrWhiteSpace(headerFontSize) ? `font-size: ${headerFontSize};` : ''}
          ${isNotNullOrWhiteSpace(headerFontWeight) ? `font-weight: ${headerFontWeight} !important;` : ''}
          ${isNotNullOrWhiteSpace(headerTextColor) ? `color: ${headerTextColor};` : 'color: #000000ff !important;'}

          &.${sortedAsc} {
            border-top: 3px solid ${isNullOrWhiteSpace(sortableIndicatorColor) ? token.colorPrimary : sortableIndicatorColor};
            padding-top: 5px;
          }
          &.${sortedDesc} {
            border-bottom: 3px solid ${isNullOrWhiteSpace(sortableIndicatorColor) ? token.colorPrimary : sortableIndicatorColor};
          }
          &.${fixedColumn} {
            position: sticky;
            z-index: 999;
            opacity: 1;
          }
          &.${relativeColumn} {
            display: inline-block;
            position: relative;
            z-index: -100;
          }

          &.${boxShadowLeft} {
            box-shadow: 5px 0 3px -2px #ccc;
          }
          &.${boxShadowRight} {
            box-shadow: -5px 0 3px -2px #ccc;
          }

          &.ellipsis {
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
        }

        /* Common cell styles for both headers and body cells */
        .${th}, .${td} {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          margin: 0;
          padding: 0.5rem; /* Default padding for all cells */

          /* Add vertical separator using pseudo-element that stretches full height */
          &::after {
            content: '';
            position: absolute;
            right: 0;
            top: 0;
            bottom: 0px;
            width: 1px;
            background-color: rgba(0, 0, 0, 0.05);
            pointer-events: none;
          }

          /* Only apply minimum height when rowHeight is auto to prevent empty cell collapse */
          ${isNullOrWhiteSpace(rowHeight) || rowHeight === 'auto' ? `
            /* Force cells to stretch to row height - !important overrides React Table inline styles */
            min-height: 44px !important;
            height: auto !important;
            align-self: stretch !important;
            display: flex !important;
            justify-content: ${bodyTextAlign === 'right'
              ? 'flex-end'
              : bodyTextAlign === 'center'
                ? 'center'
                : 'flex-start'} !important;
            align-items: center !important;

            /* Force empty cells to maintain height */
            &:empty::before {
              content: '';
              display: inline-block;
            }
          ` : ''}

          /* In this example we use an absolutely position resizer, so this is required. */
          position: relative;

          /* Allow overflow for cells with forms to show validation messages */
          &:has(.sha-form-cell) {
            overflow: visible;
          }

          /* Icon-only action cells: reduced side padding so the icon fits a strict icon-width column */
          &.${shaActionCell} {
            padding: 0.5rem 0.25rem;
            justify-content: center !important;
          }

          .resizer {
            /* prevents from scrolling while dragging on touch devices */
            /* touch-action :none; */

            &.isResizing {
              border-right: 1px solid gray;
            }

            height: 100%;
            border-right: 1px solid rgba(0, 0, 0, 0.05);
            touch-action: none;
            display: inline-block;
            position: absolute;
            width: 5px;
            top: 0;
            bottom: 0;
            right: -0.5px;
            cursor: col-resize;
            z-index: 10;
          }
          &.${fixedColumn} {
            position: sticky;
            z-index: 10;
            opacity: 1;
            .sha-link {
              color: ${token.colorPrimary};
            }
          }
          &.${relativeColumn} {
            display: inline-block;
            position: relative;
            z-index: 0;
          }
          &.${boxShadowLeft} {
            box-shadow: 5px 0 3px -2px #ccc;
          }
          &.${boxShadowRight} {
            box-shadow: -5px 0 3px -2px #ccc;
          }
        }

        /* Table body cell-specific padding from rowPadding prop */
        .${td} {
          ${isNotNullOrWhiteSpace(effectivePadding) ? `padding: ${effectivePadding};` : ''}
        }

        /* Top-align siblings of a tall form cell so CRUD/data cells don't drift to the middle (issue #4054) */
        .${tr}:has(.sha-form-cell) {
          .${th}, .${td} {
            align-items: flex-start !important;
          }
        }
      }
    `,


  );
  return {
    shaReactTable,
  };
});
