import { createGlobalStyle, createStyles, SerializedStyles } from "antd-style";
import { ILayoutColor } from "./model";
import { NamedExoticComponent } from "react";
import { isNotNullOrWhiteSpace, isNullOrWhiteSpace } from "@/utils/nullables";

interface IStyleProps {
  colors?: ILayoutColor | undefined;
  fontSize?: string | undefined;
  isScrolling: boolean;
  padding?: { x: number; y: number } | undefined;
  itemStyle?: string | undefined;
  styleOnHover?: string | undefined;
  styleOnSelected?: string | undefined;
  menuItemStyle?: string | undefined;
  width?: string | undefined;
  fontStyles?: React.CSSProperties | undefined;
}

interface IGlobalMenuProps {
  colors?: ILayoutColor | undefined;
  padding?: { x: number; y: number } | undefined;
  itemStyle?: string | undefined;
  styleOnHover?: string | undefined;
  styleOnSelected?: string | undefined;
  styleOnSubMenu?: string | undefined;
  menuItemStyle?: string | undefined;
  fontStyles?: React.CSSProperties | undefined;
  menuId?: string | undefined;
}

const BLACK_CLR = "#000000e0";

const orDefault = (value: string | null | undefined, defaultValue: string): string =>
  isNullOrWhiteSpace(value) ? defaultValue : value;

export type StyleResponse = {
  menuContainer: SerializedStyles;
  scrollRow: SerializedStyles;
  menuWrapper: SerializedStyles;
  menuWrapperScroll: SerializedStyles | undefined;
  shaMenu: string;
  shaHamburgerItem: SerializedStyles;
  scrollButtons: SerializedStyles;
  scrollButton: SerializedStyles;
};

export const useStyles = createStyles<IStyleProps, StyleResponse>(
  (
    { css, cx, prefixCls },
    {
      colors,
      fontSize,
      isScrolling,
      padding,
      itemStyle,
      styleOnHover,
      styleOnSelected,
      menuItemStyle,
      width,
      fontStyles,
    },
  ) => {
    const menuContainer = css`
      display: flex;
      flex-direction: row;
      white-space: nowrap;
      align-items: center;
      height: auto;
      min-height: 100%;
      width: ${width};
      padding: ${isScrolling ? '0' : '2px 0'};
      overflow: visible !important;
    `;

    // Unlike menuContainer, has no height of its own, so stretch here sizes buttons to the menu's real height.
    const scrollRow = css`
      display: flex;
      flex-direction: row;
      flex: 1 1 auto;
      min-width: 0;
      align-items: stretch;
    `;

    const menuWrapper = css`
      flex-direction: row;
      white-space: nowrap;
      align-items: center;
      scroll-behavior: smooth;
      scrollbar-width: none;
      overflow-y: visible !important;
      margin: 0;
      padding: 0;

      ::-webkit-scrollbar {
        display: none;
      }
    `;

    const menuWrapperScroll = isScrolling
      ? css`
        display: flex;
        flex: 1 1 auto;
        min-width: 0;
        overflow-x: scroll;
        overflow-y: visible !important;
      `
      : undefined;

    const shaMenu = cx(
      `.${prefixCls}-menu`,
      css`
        border: none;
        width: ${isScrolling ? 'auto' : width};
        min-width: ${isScrolling ? '100%' : 'auto'};
        ${isNotNullOrWhiteSpace(colors?.itemBackground) ? `background: ${colors.itemBackground};` : ''}
        font-size: ${isNotNullOrWhiteSpace(fontSize) ? `${fontSize}px` : fontStyles?.fontSize};
        font-weight: ${fontStyles?.fontWeight};
        font-family: ${fontStyles?.fontFamily};
        overflow: visible !important;

        .${prefixCls}-menu-item::after,
          .${prefixCls}-menu-item-active::after,
          .${prefixCls}-menu-item-selected::after,
          .${prefixCls}-menu-submenu::after,
          .${prefixCls}-menu-submenu-open::after,
          .${prefixCls}-menu-submenu-active::after {
          border: none !important;
        }

        /* Show arrows for horizontal menu items with children */
        &.${prefixCls}-menu-horizontal > .${prefixCls}-menu-submenu > .${prefixCls}-menu-submenu-title .${prefixCls}-menu-submenu-arrow {
          display: inline-block !important;
        }

        .${prefixCls}-menu-item {
          ${isNotNullOrWhiteSpace(itemStyle)
              ? `padding: ${(padding?.y ?? 0) !== 0 ? `${Math.max(0, (padding?.y ?? 0) - 1)}px` : '0'} ${(padding?.x ?? 0) !== 0 ? `${padding?.x ?? 0}px` : '3px'} !important;`
              : `padding: ${(padding?.y ?? 0) !== 0 ? `${padding?.y ?? 0}px` : '0'} ${(padding?.x ?? 0) !== 0 ? `${padding?.x ?? 0}px` : '3px'} !important;`
          }
          ${isNullOrWhiteSpace(itemStyle) ? `color: ${colors?.itemColor ?? BLACK_CLR} !important;` : `color: ${colors?.itemColor ?? BLACK_CLR};`}
          ${isNullOrWhiteSpace(itemStyle)
            ? (isNotNullOrWhiteSpace(colors?.itemBackground)
              ? `background: ${colors.itemBackground} !important;`
              : 'background: transparent !important;')
            : (isNotNullOrWhiteSpace(colors?.itemBackground)
              ? `background: ${colors.itemBackground};`
              : 'background: transparent;')}
          margin-right: 0;
          margin-bottom: 0;
          font-family: ${fontStyles?.fontFamily};
          font-size: ${isNotNullOrWhiteSpace(fontSize) ? `${fontSize}px` : fontStyles?.fontSize};
          font-weight: ${fontStyles?.fontWeight};
          border-radius: 0;
          box-sizing: border-box;
          ${isNullOrWhiteSpace(menuItemStyle) ? '' : menuItemStyle}
          ${isNullOrWhiteSpace(itemStyle) ? '' : itemStyle}

          .anticon {
            margin-left: 10px;
            color: ${isNotNullOrWhiteSpace(itemStyle) ? 'inherit' : 'currentColor'};
          }
        }

        /* Only apply to top-level submenus */
        &.${prefixCls}-menu-horizontal > .${prefixCls}-menu-submenu {
          padding: 0 !important;
          overflow: visible !important;
          border-radius: 0;
          height: auto;

          > .${prefixCls}-menu-submenu-title {
            color: ${colors?.itemColor ?? BLACK_CLR};
            ${isNotNullOrWhiteSpace(colors?.itemBackground) ? `background: ${colors.itemBackground};` : 'background: transparent;'}
            font-family: ${fontStyles?.fontFamily};
            font-size: ${isNotNullOrWhiteSpace(fontSize) ? `${fontSize}px` : fontStyles?.fontSize};
            font-weight: ${fontStyles?.fontWeight};
            display: flex !important;
            align-items: center !important;
            ${isNotNullOrWhiteSpace(itemStyle)
                ? `padding: ${(padding?.y ?? 0) !== 0 ? `${Math.max(0, (padding?.y ?? 0) - 1)}px` : '0'} ${(padding?.x ?? 0) !== 0 ? `${padding?.x ?? 0}px` : '3px'} !important;`
                : `padding: ${(padding?.y ?? 0) !== 0 ? `${padding?.y ?? 0}px` : '0'} ${(padding?.x ?? 0) !== 0 ? `${padding?.x ?? 0}px` : '3px'} !important;`
            }
            margin-bottom: 0;
            border-radius: 0;
            box-sizing: border-box;
            ${isNullOrWhiteSpace(menuItemStyle) ? '' : menuItemStyle}
            ${isNullOrWhiteSpace(itemStyle) ? '' : itemStyle}

            .${prefixCls}-menu-title-content {
              flex: 1 !important;
              display: flex !important;
              align-items: center !important;
            }

            .${prefixCls}-icon {
              font-size: ${isNotNullOrWhiteSpace(fontSize) ? `${fontSize}px` : fontStyles?.fontSize};
              color: ${isNotNullOrWhiteSpace(itemStyle) ? 'inherit' : `${colors?.itemColor ?? BLACK_CLR}`};
              margin-left: 10px;

              &:hover {
                ${isNullOrWhiteSpace(styleOnHover) ? '' : styleOnHover}
                ${isNullOrWhiteSpace(styleOnHover) ? `color: ${orDefault(colors?.hoverItemColor, BLACK_CLR)};` : ''}
              }
            }

            .anticon {
              margin-left: 10px;
              color: ${isNotNullOrWhiteSpace(itemStyle) ? 'inherit' : 'currentColor'};
            }

            .${prefixCls}-menu-submenu-arrow {
              margin-left: auto !important;
              padding-left: 4px !important;
              position: static !important;
              display: inline-block !important;
              inset: unset !important;
              transform: none !important;
              color: ${isNotNullOrWhiteSpace(itemStyle) ? 'inherit' : `${colors?.itemColor ?? BLACK_CLR}`} !important;
            }
          }

        }

        /* Apply hover styles specifically to top-level submenu title, not container */
        &.${prefixCls}-menu-horizontal > .${prefixCls}-menu-submenu:hover {
          > .${prefixCls}-menu-submenu-title {
            color: ${orDefault(colors?.hoverItemColor, BLACK_CLR)};
            background: ${orDefault(colors?.hoverItemBackground, 'white')} !important;
            ${isNullOrWhiteSpace(styleOnHover) ? '' : styleOnHover}

            .${prefixCls}-icon,
            .anticon {
              ${isNullOrWhiteSpace(styleOnHover) ? `color: ${orDefault(colors?.hoverItemColor, BLACK_CLR)};` : ''}
            }

            .${prefixCls}-menu-submenu-arrow {
              ${isNullOrWhiteSpace(styleOnHover) ? `color: ${orDefault(colors?.hoverItemColor, BLACK_CLR)} !important;` : ''}
            }
          }
        }

        /* Apply hover styles to regular menu items */
        .${prefixCls}-menu-item:hover {
          color: ${orDefault(colors?.hoverItemColor, BLACK_CLR)} !important;
          background: ${orDefault(colors?.hoverItemBackground, 'white')} !important;
          ${isNullOrWhiteSpace(styleOnHover) ? '' : styleOnHover}

          .anticon {
            ${isNullOrWhiteSpace(styleOnHover) ? `color: ${orDefault(colors?.hoverItemColor, BLACK_CLR)} !important;` : ''}
          }
        }

        .${prefixCls}-menu-item-active {
          color: ${orDefault(colors?.hoverItemColor, BLACK_CLR)};
          background: ${orDefault(colors?.hoverItemBackground, 'white')} !important;
          ${isNullOrWhiteSpace(styleOnHover) ? '' : styleOnHover}
        }

        .${prefixCls}-menu-submenu-active {
          /* Removed hover styles from active state - they should only apply on :hover */
        }

        &.${prefixCls}-menu-horizontal > .${prefixCls}-menu-submenu-active.${prefixCls}-menu-submenu-selected {
          background: ${isNotNullOrWhiteSpace(colors?.selectedItemBackground)
            ? `${colors.selectedItemBackground} !important`
            : "white"};

          > .${prefixCls}-menu-submenu-title {
            color: ${isNotNullOrWhiteSpace(colors?.selectedItemColor)
              ? `${colors.selectedItemColor} !important`
              : BLACK_CLR};
            font-family: ${fontStyles?.fontFamily};
            font-size: ${isNotNullOrWhiteSpace(fontSize) ? `${fontSize}px` : fontStyles?.fontSize};
            font-weight: ${fontStyles?.fontWeight};
          }
          ${isNullOrWhiteSpace(styleOnSelected) ? '' : styleOnSelected}
        }

        .${prefixCls}-menu-item-selected {
          background: ${isNotNullOrWhiteSpace(colors?.selectedItemBackground)
            ? `${colors.selectedItemBackground} !important`
            : "white"};
          color: ${isNotNullOrWhiteSpace(colors?.selectedItemColor)
            ? `${colors.selectedItemColor} !important`
            : BLACK_CLR};
          ${isNullOrWhiteSpace(styleOnSelected) ? '' : styleOnSelected}
        }

        &.${prefixCls}-menu-horizontal > .${prefixCls}-menu-submenu-selected {
          background: ${isNotNullOrWhiteSpace(colors?.selectedItemBackground)
            ? `${colors.selectedItemBackground} !important`
            : "white"};

          > .${prefixCls}-menu-submenu-title {
            color: ${isNotNullOrWhiteSpace(colors?.selectedItemColor)
              ? `${colors.selectedItemColor} !important`
              : BLACK_CLR};
            font-family: ${fontStyles?.fontFamily};
            font-size: ${isNotNullOrWhiteSpace(fontSize) ? `${fontSize}px` : fontStyles?.fontSize};
            font-weight: ${fontStyles?.fontWeight};
          }
          ${isNullOrWhiteSpace(styleOnSelected) ? '' : styleOnSelected}
        }

        ::-webkit-scrollbar {
          display: none;
        }
      `,
    );

    const shaHamburgerItem = css`
      .${prefixCls}icon {
        &.${prefixCls}icon-menu {
          margin-right: 10px;
        }
      }
    `;

    const scrollButtons = css`
      width: 80px;
      display: flex;
      color: ${colors?.itemColor};
      ${isNotNullOrWhiteSpace(colors?.itemBackground) ? `background: ${colors.itemBackground};` : ''}
      flex-direction: row;
      justify-content: center;
      align-items: stretch;
      margin: 0;
      padding: 0;
      gap: 0;
    `;

    // Height comes from scrollRow's stretch, not set here.
    const scrollButton = css`
      cursor: pointer;
      padding: 0 5px;
      margin: 0;
      transition: background 0.3s;
      width: 40px;
      flex: 0 0 40px;
      align-items: center;
      justify-content: center;
      display: flex;
      background: ${orDefault(colors?.itemBackground, 'transparent')};
      color: ${orDefault(colors?.itemColor, BLACK_CLR)};
      ${isNullOrWhiteSpace(menuItemStyle) ? '' : menuItemStyle}
      ${isNullOrWhiteSpace(itemStyle) ? '' : itemStyle}
      box-sizing: border-box;

      .anticon {
        color: inherit;
      }

      &:hover {
        background: ${isNotNullOrWhiteSpace(colors?.hoverItemBackground)
          ? `${colors.hoverItemBackground}`
          : "#e8e8e8"};
        color: ${orDefault(colors?.hoverItemColor, BLACK_CLR)};
        z-index: 1;

        ${styleOnHover}
      }
    `;

    return {
      menuContainer,
      scrollRow,
      menuWrapper,
      menuWrapperScroll,
      shaMenu,
      shaHamburgerItem,
      scrollButtons,
      scrollButton,
    };
  },
);

export const GlobalMenuStyles: NamedExoticComponent<IGlobalMenuProps> = createGlobalStyle`
  /* Allow borders to extend beyond container without adding height */
  .${(p) => p.theme.prefixCls}-menu.${(p) => p.theme.prefixCls}-menu-horizontal {
    overflow: visible;
  }

  /* Enable text overflow with ellipsis for all menu items */
  .${(p) => p.theme.prefixCls}-menu-title-content {
    overflow: hidden !important;
    text-overflow: ellipsis !important;
    white-space: nowrap !important;
  }

  /* Standardize dropdown widths globally */
  .${(p) => p.theme.prefixCls}-menu-submenu-popup .${(p) => p.theme.prefixCls}-menu {
    min-width: 200px !important;
    max-width: 400px !important;
    width: 200px !important;
  }

  /* Show arrows for horizontal menu items with children */
  .${(p) => p.theme.prefixCls}-menu-horizontal > .${(p) => p.theme.prefixCls}-menu-submenu > .${(p) => p.theme.prefixCls}-menu-submenu-title .${(p) => p.theme.prefixCls}-menu-submenu-arrow {
    display: inline-block !important;
  }

  .${(p) => p.theme.prefixCls}-menu-sub,
  .${(p) => p.theme.prefixCls}-menu-inline,
  .${(p) => p.theme.prefixCls}-menu {

    border: none !important;
    box-shadow: 0 3px 6px -4px rgba(0, 0, 0, 0.12), 0 6px 16px 0 rgba(0, 0, 0, 0.08), 0 9px 28px 8px rgba(0, 0, 0, 0.05) !important;
    font-family: ${(p) => p.fontStyles?.fontFamily} !important;
    font-weight: ${(p) => p.fontStyles?.fontWeight} !important;
    text-align: ${(p) => p.fontStyles?.textAlign} !important;

    .${(p) => p.theme.prefixCls}-menu-submenu-arrow {
      display: none !important;
    }

    .${(p) => p.theme.prefixCls}-menu-item {
      color: ${(p) => orDefault(p.colors?.subItemColor, orDefault(p.colors?.itemColor, BLACK_CLR))};
      ${(p) => isNotNullOrWhiteSpace(p.colors?.subItemBackground) ? `background: ${p.colors.subItemBackground};` : ''}
      font-family: ${(p) => p.fontStyles?.fontFamily} !important;
      font-weight: ${(p) => p.fontStyles?.fontWeight} !important;
      text-align: ${(p) => p.fontStyles?.textAlign} !important;
      ${(p) => isNullOrWhiteSpace(p.menuItemStyle) ? '' : p.menuItemStyle}
      ${(p) => isNullOrWhiteSpace(p.styleOnSubMenu) ? '' : p.styleOnSubMenu}

      .anticon {
        margin-right: 10px !important;
        margin-left: 0 !important;
      }

      &:hover {
        color: ${(p) => orDefault(p.colors?.hoverItemColor, BLACK_CLR)};
        background: ${(p) => orDefault(p.colors?.hoverItemBackground, 'white')} !important;
        ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? '' : p.styleOnHover}

        .anticon {
          ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)};` : ''}
        }
      }

      &.${(p) => p.theme.prefixCls}-menu-item-selected {
        color: ${(p) => orDefault(p.colors?.selectedItemColor, BLACK_CLR)} !important;
        background: ${(p) => orDefault(p.colors?.selectedItemBackground, 'white')} !important;
        ${(p) => isNullOrWhiteSpace(p.styleOnSelected) ? '' : p.styleOnSelected}
      }
    }

    /* Parent submenu items (items that have children) */
    .${(p) => p.theme.prefixCls}-menu-submenu {
      padding: 0 !important;
      border-radius: 0 !important;

      .${(p) => p.theme.prefixCls}-menu-submenu-title {
        color: ${(p) => orDefault(p.colors?.subItemColor, orDefault(p.colors?.itemColor, BLACK_CLR))};
        ${(p) => isNotNullOrWhiteSpace(p.colors?.subItemBackground) ? `background: ${p.colors.subItemBackground};` : ''}
        border-radius: 0 !important;
        font-family: ${(p) => p.fontStyles?.fontFamily} !important;
        font-weight: ${(p) => p.fontStyles?.fontWeight} !important;
        text-align: ${(p) => p.fontStyles?.textAlign} !important;
        ${(p) => isNullOrWhiteSpace(p.menuItemStyle) ? '' : p.menuItemStyle}
        ${(p) => isNullOrWhiteSpace(p.styleOnSubMenu) ? '' : p.styleOnSubMenu}
        display: flex !important;
        align-items: center !important;

        .${(p) => p.theme.prefixCls}-menu-title-content {
          flex: 1 !important;
          display: flex !important;
          align-items: center !important;
        }

        .anticon {
          margin-right: 10px !important;
          margin-left: 0 !important;
          color: ${(p) => isNotNullOrWhiteSpace(p.styleOnSubMenu) ? 'inherit' : 'currentColor'};
        }

        .${(p) => p.theme.prefixCls}-menu-submenu-arrow {
          color: ${(p) => isNotNullOrWhiteSpace(p.styleOnSubMenu) ? 'inherit' : (orDefault(p.colors?.subItemColor, orDefault(p.colors?.itemColor, BLACK_CLR)))};
          margin-left: auto !important;
          padding-left: 4px !important;
          position: static !important;
          display: inline-block !important;
          inset: unset !important;
          transform: none !important;
        }
      }

      /* Apply hover styles to title */
      &:hover {
        .${(p) => p.theme.prefixCls}-menu-submenu-title {
          color: ${(p) => orDefault(p.colors?.hoverItemColor, BLACK_CLR)};
          background: ${(p) => orDefault(p.colors?.hoverItemBackground, 'white')} !important;
          ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? '' : p.styleOnHover}

          .anticon {
            ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)};` : ''}
          }

          .${(p) => p.theme.prefixCls}-menu-submenu-arrow {
            ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)} !important;` : ''}
          }
        }
      }

      &.${(p) => p.theme.prefixCls}-menu-submenu-selected {
        .${(p) => p.theme.prefixCls}-menu-submenu-title {
          color: ${(p) => orDefault(p.colors?.selectedItemColor, BLACK_CLR)} !important;
          background: ${(p) => orDefault(p.colors?.selectedItemBackground, 'white')} !important;
          ${(p) => isNullOrWhiteSpace(p.styleOnSelected) ? '' : p.styleOnSelected}
        }
      }
    }

    .${(p) => p.theme.prefixCls}-menu-item-active {
      ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `
        color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)};
        background: ${orDefault(p.colors?.hoverItemBackground, 'white')};
      ` : p.styleOnHover}

      .${(p) => p.theme.prefixCls}-menu-title-content {
        ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)};` : ''}
      }

      .anticon {
        ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)};` : ''}
      }
    }

    .${(p) => p.theme.prefixCls}-menu-submenu-active {
      /* Removed hover styles from active state - they should only apply on :hover */

      /* When submenu has a selected child */
      &.${(p) => p.theme.prefixCls}-menu-submenu-selected {
        .${(p) => p.theme.prefixCls}-menu-submenu-title {
          color: ${(p) => orDefault(p.colors?.selectedItemColor, BLACK_CLR)} !important;
          background: ${(p) => orDefault(p.colors?.selectedItemBackground, 'white')} !important;
          ${(p) => isNullOrWhiteSpace(p.styleOnSelected) ? '' : p.styleOnSelected}
        }
      }
    }
  }

  /* Drawer menu items - ensure consistent height and padding for all items */
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-item,
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-submenu .${(p) => p.theme.prefixCls}-menu-submenu-title {
    height: 40px !important;
    line-height: 40px !important;
  }

  /* Top-level drawer menu items - apply itemStyle */
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-drawer-body > .${(p) => p.theme.prefixCls}-menu.${(p) => p.theme.prefixCls}-menu-inline > .${(p) => p.theme.prefixCls}-menu-item {
    padding: ${(p) => (p.padding?.y ?? 0) !== 0 ? `${p.padding?.y ?? 0}px` : '0'} ${(p) => (p.padding?.x ?? 0) !== 0 ? `${p.padding?.x ?? 0}px` : '3px'} !important;
    height: 40px !important;
    line-height: 40px !important;
    color: ${(p) => orDefault(p.colors?.itemColor, BLACK_CLR)};
    ${(p) => isNotNullOrWhiteSpace(p.colors?.itemBackground) ? `background: ${p.colors.itemBackground};` : ''}
    ${(p) => isNullOrWhiteSpace(p.itemStyle) ? '' : p.itemStyle}

    .anticon {
      color: ${(p) => isNotNullOrWhiteSpace(p.itemStyle) ? 'inherit' : 'currentColor'};
    }
  }

  /* Top-level drawer submenu titles - apply itemStyle */
  .horizontal-menu-drawer-${(p) => p.menuId}
    .${(p) => p.theme.prefixCls}-drawer-body
    > .${(p) => p.theme.prefixCls}-menu.${(p) => p.theme.prefixCls}-menu-inline
    > .${(p) => p.theme.prefixCls}-menu-submenu
    > .${(p) => p.theme.prefixCls}-menu-submenu-title {
    padding: ${(p) => (p.padding?.y ?? 0) !== 0 ? `${p.padding?.y ?? 0}px` : '0'} ${(p) => (p.padding?.x ?? 0) !== 0 ? `${p.padding?.x ?? 0}px` : '3px'} !important;
    height: 40px !important;
    line-height: 40px !important;
    color: ${(p) => orDefault(p.colors?.itemColor, BLACK_CLR)};
    ${(p) => isNotNullOrWhiteSpace(p.colors?.itemBackground) ? `background: ${p.colors.itemBackground};` : ''}
    ${(p) => isNullOrWhiteSpace(p.itemStyle) ? '' : p.itemStyle}

    .anticon {
      color: ${(p) => isNotNullOrWhiteSpace(p.itemStyle) ? 'inherit' : 'currentColor'};
    }

    .${(p) => p.theme.prefixCls}-menu-submenu-arrow {
      color: ${(p) => isNotNullOrWhiteSpace(p.itemStyle) ? 'inherit' : (orDefault(p.colors?.itemColor, BLACK_CLR))};
    }
  }

  /* Drawer submenu items - use subItem colors and reset itemStyle properties */
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-sub .${(p) => p.theme.prefixCls}-menu-item {
    color: ${(p) => orDefault(p.colors?.subItemColor, orDefault(p.colors?.itemColor, BLACK_CLR))} !important;
    ${(p) => isNotNullOrWhiteSpace(p.colors?.subItemBackground) ? `background: ${p.colors.subItemBackground} !important;` : ''}
    border: none !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    ${(p) => isNullOrWhiteSpace(p.styleOnSubMenu) ? '' : p.styleOnSubMenu};

    .anticon {
      color: ${(p) => isNotNullOrWhiteSpace(p.styleOnSubMenu) ? 'inherit' : `${orDefault(p.colors?.subItemColor, orDefault(p.colors?.itemColor, BLACK_CLR))}`} !important;
    }

    &:hover {
      color: ${(p) => orDefault(p.colors?.hoverItemColor, BLACK_CLR)} !important;
      background: ${(p) => orDefault(p.colors?.hoverItemBackground, 'white')} !important;
      ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? '' : p.styleOnHover};

      .anticon {
        ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)} !important;` : ''}
      }
    }

    &.${(p) => p.theme.prefixCls}-menu-item-selected {
      color: ${(p) => orDefault(p.colors?.selectedItemColor, BLACK_CLR)} !important;
      background: ${(p) => orDefault(p.colors?.selectedItemBackground, 'white')} !important;
      ${(p) => isNullOrWhiteSpace(p.styleOnSelected) ? '' : p.styleOnSelected};
    }
  }

  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-sub .${(p) => p.theme.prefixCls}-menu-submenu-title {
    color: ${(p) => orDefault(p.colors?.subItemColor, orDefault(p.colors?.itemColor, BLACK_CLR))} !important;
    ${(p) => isNotNullOrWhiteSpace(p.colors?.subItemBackground) ? `background: ${p.colors.subItemBackground} !important;` : ''}
    border: none !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    ${(p) => isNullOrWhiteSpace(p.styleOnSubMenu) ? '' : p.styleOnSubMenu};

    .anticon {
      color: ${(p) => isNotNullOrWhiteSpace(p.styleOnSubMenu) ? 'inherit' : `${orDefault(p.colors?.subItemColor, orDefault(p.colors?.itemColor, BLACK_CLR))}`} !important;
    }

    .${(p) => p.theme.prefixCls}-menu-submenu-arrow {
      color: ${(p) => isNotNullOrWhiteSpace(p.styleOnSubMenu) ? 'inherit' : `${orDefault(p.colors?.subItemColor, orDefault(p.colors?.itemColor, BLACK_CLR))}`} !important;
    }

    &:hover {
      color: ${(p) => orDefault(p.colors?.hoverItemColor, BLACK_CLR)} !important;
      background: ${(p) => orDefault(p.colors?.hoverItemBackground, 'white')} !important;
      ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? '' : p.styleOnHover};

      .anticon {
        ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)} !important;` : ''}
      }

      .${(p) => p.theme.prefixCls}-menu-submenu-arrow {
        ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)} !important;` : ''}
      }
    }
  }

  .horizontal-menu-drawer-${(p) => p.menuId}
    .${(p) => p.theme.prefixCls}-menu-sub
    .${(p) => p.theme.prefixCls}-menu-submenu.${(p) =>
      p.theme.prefixCls}-menu-submenu-selected
    .${(p) => p.theme.prefixCls}-menu-submenu-title {
    color: ${(p) => orDefault(p.colors?.selectedItemColor, BLACK_CLR)} !important;
    background: ${(p) => orDefault(p.colors?.selectedItemBackground, 'white')} !important;
    ${(p) => isNullOrWhiteSpace(p.styleOnSelected) ? '' : p.styleOnSelected};
  }
`;

export const ScopedMenuStyles: NamedExoticComponent<IGlobalMenuProps> = createGlobalStyle`
  /* Allow borders to extend beyond container without adding height for scoped menus */
  .horizontal-menu-${(p) => p.menuId}.${(p) => p.theme.prefixCls}-menu-horizontal {
    overflow: visible;
  }

  /* Enable text overflow with ellipsis for all menu items in scoped menus */
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-title-content,
  .horizontal-menu-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-title-content {
    overflow: hidden !important;
    text-overflow: ellipsis !important;
    white-space: nowrap !important;
  }

  /* Standardize dropdown widths for scoped horizontal menus */
  .horizontal-menu-${(p) => p.menuId}-dropdown.${(p) => p.theme.prefixCls}-menu-submenu-popup .${(p) => p.theme.prefixCls}-menu {
    min-width: 200px !important;
    max-width: 400px !important;
    width: 200px !important;
  }

  /* Show arrows for horizontal menu items with children */
  .horizontal-menu-${(p) => p.menuId}.${(p) => p.theme.prefixCls}-menu-horizontal
    > .${(p) => p.theme.prefixCls}-menu-submenu
    > .${(p) => p.theme.prefixCls}-menu-submenu-title
    .${(p) => p.theme.prefixCls}-menu-submenu-arrow {
    display: inline-block !important;
  }

  .horizontal-menu-drawer-${(p) => p.menuId}.${(p) => p.theme.prefixCls}-drawer {
    .${(p) => p.theme.prefixCls}-drawer-content-wrapper,
    .${(p) => p.theme.prefixCls}-drawer-content {
    }
    .${(p) => p.theme.prefixCls}-drawer-header {
      color: ${(p) => orDefault(p.colors?.itemColor, BLACK_CLR)};
      font-family: ${(p) => p.fontStyles?.fontFamily} !important;
      font-weight: ${(p) => p.fontStyles?.fontWeight} !important;
      text-align: ${(p) => p.fontStyles?.textAlign} !important;
      border-bottom: none !important;

      .${(p) => p.theme.prefixCls}-drawer-title {
        color: ${(p) => orDefault(p.colors?.itemColor, BLACK_CLR)};
        font-family: ${(p) => p.fontStyles?.fontFamily} !important;
        font-weight: ${(p) => p.fontStyles?.fontWeight} !important;
        text-align: ${(p) => p.fontStyles?.textAlign} !important;
      }
    }

    .${(p) => p.theme.prefixCls}-drawer-body {
      padding: 0 !important;
    }
  }

  /* Submenu container styles for drawer */
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-sub {
    border: none !important;
    font-family: ${(p) => p.fontStyles?.fontFamily} !important;
    font-weight: ${(p) => p.fontStyles?.fontWeight} !important;
    text-align: ${(p) => p.fontStyles?.textAlign} !important;
  }

  /* Override Ant Design's default grey background on inline submenus */
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-inline .${(p) => p.theme.prefixCls}-menu-sub.${(p) => p.theme.prefixCls}-menu-inline {
    background: ${(p) => orDefault(p.colors?.subItemBackground, 'white')} !important;
  }

  /* Hover styles for drawer leaf menu items (overflow=menu) */
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-item:hover {
    color: ${(p) => orDefault(p.colors?.hoverItemColor, BLACK_CLR)} !important;
    background: ${(p) => orDefault(p.colors?.hoverItemBackground, 'white')} !important;
    ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? '' : p.styleOnHover}

    .anticon {
      ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)} !important;` : ''}
    }
  }

  /* Anchors inside drawer items don't inherit color by default. Force inherit so the
     <a>/.nav-links-renderer always picks up whatever color is set on the parent .ant-menu-item
     — including base color, :hover color, and any custom styleOnHover overrides. */
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-item a,
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-item .nav-links-renderer {
    color: inherit !important;
  }

  /* Explicit higher-specificity hover for drawer SUB items (inside .ant-menu-sub).
     The base rule for sub items uses !important on color, and the nested &:hover that
     was meant to override it isn't winning the cascade in some configurations. */
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-sub .${(p) => p.theme.prefixCls}-menu-item:hover,
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-sub .${(p) => p.theme.prefixCls}-menu-submenu > .${(p) => p.theme.prefixCls}-menu-submenu-title:hover {
    color: ${(p) => orDefault(p.colors?.hoverItemColor, BLACK_CLR)} !important;
    background: ${(p) => orDefault(p.colors?.hoverItemBackground, 'white')} !important;
    ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? '' : p.styleOnHover}
  }

  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-sub .${(p) => p.theme.prefixCls}-menu-item:hover .anticon,
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-sub .${(p) => p.theme.prefixCls}-menu-submenu-title:hover .anticon,
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-sub .${(p) => p.theme.prefixCls}-menu-submenu-title:hover .${(p) => p.theme.prefixCls}-menu-submenu-arrow {
    ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)} !important;` : ''}
  }

  /* Hover styles for drawer submenu titles (overflow=menu) */
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-submenu > .${(p) => p.theme.prefixCls}-menu-submenu-title:hover {
    color: ${(p) => orDefault(p.colors?.hoverItemColor, BLACK_CLR)} !important;
    background: ${(p) => orDefault(p.colors?.hoverItemBackground, 'white')} !important;
    ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? '' : p.styleOnHover}

    .${(p) => p.theme.prefixCls}-menu-submenu-arrow,
    .anticon {
      ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)} !important;` : ''}
    }
  }

  /* Same inherit treatment for anchors inside drawer submenu titles. */
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-submenu-title a,
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-submenu-title .nav-links-renderer {
    color: inherit !important;
  }

  /* Submenu container styles for horizontal menu dropdowns */
  .horizontal-menu-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-sub,
  .horizontal-menu-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-inline,
  .horizontal-menu-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu {
    border: none !important;
    font-family: ${(p) => p.fontStyles?.fontFamily} !important;
    font-weight: ${(p) => p.fontStyles?.fontWeight} !important;
    text-align: ${(p) => p.fontStyles?.textAlign} !important;
  }

  /* Hide submenu arrows only for horizontal menu (not drawer) */
  .horizontal-menu-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-sub,
  .horizontal-menu-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-inline,
  .horizontal-menu-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu {
    .${(p) => p.theme.prefixCls}-menu-submenu-arrow {
      display: none !important;
    }
  }

  /* Show submenu arrows for drawer menu */
  .horizontal-menu-drawer-${(p) => p.menuId}.${(p) => p.theme.prefixCls}-drawer .${(p) => p.theme.prefixCls}-drawer-body .${(p) => p.theme.prefixCls}-menu-sub,
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-sub,
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-inline,
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu,
  .horizontal-menu-drawer-${(p) => p.menuId}-menu.${(p) => p.theme.prefixCls}-menu .${(p) => p.theme.prefixCls}-menu-sub,
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-drawer-body .${(p) => p.theme.prefixCls}-menu-sub {
    .${(p) => p.theme.prefixCls}-menu-submenu-arrow {
      display: inline-block !important;
    }
  }

  .horizontal-menu-drawer-${(p) => p.menuId}.${(p) => p.theme.prefixCls}-drawer .${(p) => p.theme.prefixCls}-drawer-body .${(p) => p.theme.prefixCls}-menu-sub,
  .horizontal-menu-drawer-${(p) => p.menuId}.${(p) => p.theme.prefixCls}-drawer .${(p) => p.theme.prefixCls}-drawer-body .${(p) => p.theme.prefixCls}-menu-sub,
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-sub,
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-inline,
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu,

  /* Horizontal menu container - ensure overflow visible */
  .horizontal-menu-${(p) => p.menuId}.${(p) => p.theme.prefixCls}-menu-horizontal {
    overflow: visible !important;
  }

  /* Top-level horizontal menu items - apply itemStyle */
  .horizontal-menu-${(p) => p.menuId}.${(p) => p.theme.prefixCls}-menu-horizontal > .${(p) => p.theme.prefixCls}-menu-item {
    ${(p) => isNullOrWhiteSpace(p.itemStyle) ? `color: ${orDefault(p.colors?.itemColor, BLACK_CLR)} !important;` : `color: ${orDefault(p.colors?.itemColor, BLACK_CLR)};`}
    ${(p) => isNullOrWhiteSpace(p.itemStyle)
      ? (isNotNullOrWhiteSpace(p.colors?.itemBackground)
        ? `background: ${p.colors.itemBackground} !important;`
        : 'background: transparent !important;')
      : (isNotNullOrWhiteSpace(p.colors?.itemBackground)
        ? `background: ${p.colors.itemBackground};`
        : 'background: transparent;')}
    font-family: ${(p) => p.fontStyles?.fontFamily} !important;
    font-weight: ${(p) => p.fontStyles?.fontWeight} !important;
    text-align: ${(p) => p.fontStyles?.textAlign} !important;
    ${(p) => isNotNullOrWhiteSpace(p.itemStyle)
        ? `padding: ${(p.padding?.y ?? 0) !== 0 ? `${Math.max(0, (p.padding?.y ?? 0) - 1)}px` : '0'} ${(p.padding?.x ?? 0) !== 0 ? `${p.padding?.x ?? 0}px` : '3px'} !important;`
        : `padding: ${(p.padding?.y ?? 0) !== 0 ? `${p.padding?.y ?? 0}px` : '0'} ${(p.padding?.x ?? 0) !== 0 ? `${p.padding?.x ?? 0}px` : '3px'} !important;`
    }
    margin-bottom: 0;
    border-radius: 0;
    box-sizing: border-box;
    ${(p) => isNullOrWhiteSpace(p.menuItemStyle) ? '' : p.menuItemStyle}
    ${(p) => isNullOrWhiteSpace(p.itemStyle) ? '' : p.itemStyle}

    .anticon {
      margin-right: 10px !important;
      margin-left: 0 !important;
    }

    &:hover {
      color: ${(p) => orDefault(p.colors?.hoverItemColor, BLACK_CLR)};
      background: ${(p) => orDefault(p.colors?.hoverItemBackground, 'white')} !important;
      ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? '' : p.styleOnHover}

      .anticon {
        ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)};` : ''}
      }
    }

    &.${(p) => p.theme.prefixCls}-menu-item-selected {
      ${(p) => isNullOrWhiteSpace(p.styleOnSelected) ? `
        color: ${orDefault(p.colors?.selectedItemColor, BLACK_CLR)} !important;
        background: ${orDefault(p.colors?.selectedItemBackground, 'white')} !important;
      ` : p.styleOnSelected}
    }
  }

  /* Top-level horizontal menu submenus - ensure overflow visible */
  .horizontal-menu-${(p) => p.menuId}.${(p) => p.theme.prefixCls}-menu-horizontal > .${(p) => p.theme.prefixCls}-menu-submenu {
    overflow: visible !important;
    height: auto;
    padding: 0 !important;
    border-radius: 0;
  }

  /* Top-level horizontal menu submenu titles - apply itemStyle */
  .horizontal-menu-${(p) => p.menuId}.${(p) => p.theme.prefixCls}-menu-horizontal > .${(p) => p.theme.prefixCls}-menu-submenu > .${(p) => p.theme.prefixCls}-menu-submenu-title {
    color: ${(p) => orDefault(p.colors?.itemColor, BLACK_CLR)};
    ${(p) => isNotNullOrWhiteSpace(p.colors?.itemBackground) ? `background: ${p.colors.itemBackground};` : 'background: transparent;'}
    font-family: ${(p) => p.fontStyles?.fontFamily} !important;
    font-weight: ${(p) => p.fontStyles?.fontWeight} !important;
    text-align: ${(p) => p.fontStyles?.textAlign} !important;
    ${(p) => isNotNullOrWhiteSpace(p.itemStyle)
        ? `padding: ${(p.padding?.y ?? 0) !== 0 ? `${Math.max(0, (p.padding?.y ?? 0) - 1)}px` : '0'} ${(p.padding?.x ?? 0) !== 0 ? `${p.padding?.x ?? 0}px` : '3px'} !important;`
        : `padding: ${(p.padding?.y ?? 0) !== 0 ? `${p.padding?.y ?? 0}px` : '0'} ${(p.padding?.x ?? 0) !== 0 ? `${p.padding?.x ?? 0}px` : '3px'} !important;`
    }
    margin-bottom: 0;
    border-radius: 0;
    box-sizing: border-box;
    ${(p) => isNullOrWhiteSpace(p.menuItemStyle) ? '' : p.menuItemStyle}
    ${(p) => isNullOrWhiteSpace(p.itemStyle) ? '' : p.itemStyle}

    .anticon {
      margin-right: 10px !important;
      margin-left: 0 !important;
      color: ${(p) => isNotNullOrWhiteSpace(p.itemStyle) ? 'inherit' : 'currentColor'};
    }

    .${(p) => p.theme.prefixCls}-menu-submenu-arrow {
      color: ${(p) => isNotNullOrWhiteSpace(p.itemStyle) ? 'inherit' : (orDefault(p.colors?.itemColor, BLACK_CLR))};
    }
  }

  .horizontal-menu-${(p) => p.menuId}.${(p) => p.theme.prefixCls}-menu-horizontal > .${(p) => p.theme.prefixCls}-menu-submenu:hover > .${(p) => p.theme.prefixCls}-menu-submenu-title {
    color: ${(p) => orDefault(p.colors?.hoverItemColor, BLACK_CLR)};
    background: ${(p) => orDefault(p.colors?.hoverItemBackground, 'white')} !important;
    ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? '' : p.styleOnHover}

    .anticon {
      ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)};` : ''}
    }

    .${(p) => p.theme.prefixCls}-menu-submenu-arrow {
      ${(p) =>
          isNullOrWhiteSpace(p.styleOnHover)
            ? `color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)};`
            : ''
      }
    }
  }

  .horizontal-menu-${(p) => p.menuId}.${(p) => p.theme.prefixCls}-menu-horizontal
    > .${(p) => p.theme.prefixCls}-menu-submenu.${(p) => p.theme.prefixCls}-menu-submenu-selected
    > .${(p) => p.theme.prefixCls}-menu-submenu-title {
    color: ${(p) => orDefault(p.colors?.selectedItemColor, BLACK_CLR)} !important;
    background: ${(p) => orDefault(p.colors?.selectedItemBackground, 'white')} !important;
    ${(p) => isNullOrWhiteSpace(p.styleOnSelected) ? '' : p.styleOnSelected}
  }

  /* Dropdown submenu items - apply styleOnSubMenu */
  .horizontal-menu-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-sub,
  .horizontal-menu-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-inline {

    .${(p) => p.theme.prefixCls}-menu-item {
      color: ${(p) => orDefault(p.colors?.subItemColor, orDefault(p.colors?.itemColor, BLACK_CLR))};
      ${(p) => isNotNullOrWhiteSpace(p.colors?.subItemBackground) ? `background: ${p.colors.subItemBackground};` : ''}
      font-family: ${(p) => p.fontStyles?.fontFamily} !important;
      font-weight: ${(p) => p.fontStyles?.fontWeight} !important;
      text-align: ${(p) => p.fontStyles?.textAlign} !important;
      ${(p) => isNullOrWhiteSpace(p.menuItemStyle) ? '' : p.menuItemStyle}
      ${(p) => isNullOrWhiteSpace(p.styleOnSubMenu) ? '' : p.styleOnSubMenu}

      .anticon {
        margin-right: 10px !important;
        margin-left: 0 !important;
      }

      &:hover {
        color: ${(p) => orDefault(p.colors?.hoverItemColor, BLACK_CLR)};
        background: ${(p) => orDefault(p.colors?.hoverItemBackground, 'white')} !important;
        ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? '' : p.styleOnHover}

        .anticon {
          ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)};` : ''}
        }
      }

      &.${(p) => p.theme.prefixCls}-menu-item-selected {
        ${(p) => isNullOrWhiteSpace(p.styleOnSelected) ? `
          color: ${orDefault(p.colors?.selectedItemColor, BLACK_CLR)} !important;
          background: ${orDefault(p.colors?.selectedItemBackground, 'white')} !important;
        ` : p.styleOnSelected}
      }
    }

    /* Nested submenu titles in dropdowns - apply styleOnSubMenu */
    .${(p) => p.theme.prefixCls}-menu-submenu {
      .${(p) => p.theme.prefixCls}-menu-submenu-title {
        color: ${(p) => orDefault(p.colors?.subItemColor, orDefault(p.colors?.itemColor, BLACK_CLR))};
        ${(p) => isNotNullOrWhiteSpace(p.colors?.subItemBackground) ? `background: ${p.colors.subItemBackground};` : ''}
        padding: ${(p) => (p.padding?.y ?? 0) !== 0 ? `${p.padding?.y ?? 0}px` : '0'} ${(p) => (p.padding?.x ?? 0) !== 0 ? `${p.padding?.x ?? 0}px` : '3px'} !important;
        font-family: ${(p) => p.fontStyles?.fontFamily} !important;
        font-weight: ${(p) => p.fontStyles?.fontWeight} !important;
        text-align: ${(p) => p.fontStyles?.textAlign} !important;
        ${(p) => isNullOrWhiteSpace(p.menuItemStyle) ? '' : p.menuItemStyle}
        ${(p) => isNullOrWhiteSpace(p.styleOnSubMenu) ? '' : p.styleOnSubMenu}
        display: flex !important;
        align-items: center !important;

        .${(p) => p.theme.prefixCls}-menu-title-content {
          flex: 1 !important;
          display: flex !important;
          align-items: center !important;
        }

        .anticon {
          margin-right: 10px !important;
          margin-left: 0 !important;
          color: ${(p) => isNotNullOrWhiteSpace(p.styleOnSubMenu) ? 'inherit' : 'currentColor'};
        }

        &:hover {
          color: ${(p) => orDefault(p.colors?.hoverItemColor, BLACK_CLR)};
          ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? '' : p.styleOnHover}
          ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `background: ${orDefault(p.colors?.hoverItemBackground, 'white')} !important;` : ''}

          .anticon {
            ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)};` : ''}
          }

          .${(p) => p.theme.prefixCls}-menu-submenu-arrow {
            ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)} !important;` : ''}
          }
        }

        .${(p) => p.theme.prefixCls}-menu-submenu-arrow {
          color: ${(p) => isNotNullOrWhiteSpace(p.styleOnSubMenu) ? 'inherit' : (orDefault(p.colors?.subItemColor, orDefault(p.colors?.itemColor, BLACK_CLR)))};
          margin-left: auto !important;
          padding-left: 4px !important;
          position: static !important;
          display: inline-block !important;
          inset: unset !important;
          transform: none !important;
        }
      }

      &.${(p) => p.theme.prefixCls}-menu-submenu-selected {
        .${(p) => p.theme.prefixCls}-menu-submenu-title {
          color: ${(p) => orDefault(p.colors?.selectedItemColor, BLACK_CLR)} !important;
          background: ${(p) => orDefault(p.colors?.selectedItemBackground, 'white')} !important;
          ${(p) => isNullOrWhiteSpace(p.styleOnSelected) ? '' : p.styleOnSelected}
        }
      }
    }

    .${(p) => p.theme.prefixCls}-menu-item-active {
      ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `
        color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)};
        background: ${orDefault(p.colors?.hoverItemBackground, 'white')};
      ` : p.styleOnHover}

      .${(p) => p.theme.prefixCls}-menu-title-content {
        ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)};` : ''}
      }

      .anticon {
        ${(p) => isNullOrWhiteSpace(p.styleOnHover) ? `color: ${orDefault(p.colors?.hoverItemColor, BLACK_CLR)};` : ''}
      }
    }

    .${(p) => p.theme.prefixCls}-menu-submenu-active {
      /* Removed hover styles from active state - they should only apply on :hover */

      /* When submenu has a selected child */
      &.${(p) => p.theme.prefixCls}-menu-submenu-selected {
        .${(p) => p.theme.prefixCls}-menu-submenu-title {
          color: ${(p) => orDefault(p.colors?.selectedItemColor, BLACK_CLR)} !important;
          background: ${(p) => orDefault(p.colors?.selectedItemBackground, 'white')} !important;
          ${(p) => isNullOrWhiteSpace(p.styleOnSelected) ? '' : p.styleOnSelected}
        }
      }
    }
  }

  /* Drawer menu items - ensure consistent height and padding for all items */
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-item,
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-submenu .${(p) => p.theme.prefixCls}-menu-submenu-title {
    height: 40px !important;
    line-height: 40px !important;
  }

  /* Top-level drawer menu items - apply itemStyle */
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-drawer-body > .${(p) => p.theme.prefixCls}-menu.${(p) => p.theme.prefixCls}-menu-inline > .${(p) => p.theme.prefixCls}-menu-item {
    padding: ${(p) => (p.padding?.y ?? 0) !== 0 ? `${p.padding?.y ?? 0}px` : '0'} ${(p) => (p.padding?.x ?? 0) !== 0 ? `${p.padding?.x ?? 0}px` : '3px'} !important;
    height: 40px !important;
    line-height: 40px !important;
    color: ${(p) => orDefault(p.colors?.itemColor, BLACK_CLR)};
    ${(p) => isNotNullOrWhiteSpace(p.colors?.itemBackground) ? `background: ${p.colors.itemBackground};` : ''}
    ${(p) => isNullOrWhiteSpace(p.itemStyle) ? '' : p.itemStyle}

    .anticon {
      color: ${(p) => isNotNullOrWhiteSpace(p.itemStyle) ? 'inherit' : 'currentColor'};
    }
  }

  /* Top-level drawer submenu titles - apply itemStyle */
  .horizontal-menu-drawer-${(p) => p.menuId}
    .${(p) => p.theme.prefixCls}-drawer-body
    > .${(p) => p.theme.prefixCls}-menu.${(p) => p.theme.prefixCls}-menu-inline
    > .${(p) => p.theme.prefixCls}-menu-submenu
    > .${(p) => p.theme.prefixCls}-menu-submenu-title {
    padding: ${(p) => (p.padding?.y ?? 0) !== 0 ? `${p.padding?.y ?? 0}px` : '0'} ${(p) => (p.padding?.x ?? 0) !== 0 ? `${p.padding?.x ?? 0}px` : '3px'} !important;
    height: 40px !important;
    line-height: 40px !important;
    color: ${(p) => orDefault(p.colors?.itemColor, BLACK_CLR)};
    ${(p) => isNotNullOrWhiteSpace(p.colors?.itemBackground) ? `background: ${p.colors.itemBackground};` : ''}
    ${(p) => isNullOrWhiteSpace(p.itemStyle) ? '' : p.itemStyle}

    .anticon {
      color: ${(p) => isNotNullOrWhiteSpace(p.itemStyle) ? 'inherit' : 'currentColor'};
    }

    .${(p) => p.theme.prefixCls}-menu-submenu-arrow {
      color: ${(p) => isNotNullOrWhiteSpace(p.itemStyle) ? 'inherit' : (orDefault(p.colors?.itemColor, BLACK_CLR))};
    }
  }

  /* Drawer submenu items - use subItem colors and reset itemStyle properties */
  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-sub .${(p) => p.theme.prefixCls}-menu-item {
    color: ${(p) => orDefault(p.colors?.subItemColor, orDefault(p.colors?.itemColor, BLACK_CLR))} !important;
    ${(p) => isNotNullOrWhiteSpace(p.colors?.subItemBackground) ? `background: ${p.colors.subItemBackground} !important;` : ''}
    border: none !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    ${(p) => isNullOrWhiteSpace(p.styleOnSubMenu) ? '' : p.styleOnSubMenu};

    .anticon {
      color: ${(p) => isNotNullOrWhiteSpace(p.styleOnSubMenu) ? 'inherit' : `${orDefault(p.colors?.subItemColor, orDefault(p.colors?.itemColor, BLACK_CLR))}`} !important;
    }
  }

  .horizontal-menu-drawer-${(p) => p.menuId} .${(p) => p.theme.prefixCls}-menu-sub .${(p) => p.theme.prefixCls}-menu-submenu-title {
    color: ${(p) => orDefault(p.colors?.subItemColor, orDefault(p.colors?.itemColor, BLACK_CLR))} !important;
    ${(p) => isNotNullOrWhiteSpace(p.colors?.subItemBackground) ? `background: ${p.colors.subItemBackground} !important;` : ''}
    border: none !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    ${(p) => isNullOrWhiteSpace(p.styleOnSubMenu) ? '' : p.styleOnSubMenu};

    .anticon {
      color: ${(p) => isNotNullOrWhiteSpace(p.styleOnSubMenu) ? 'inherit' : `${orDefault(p.colors?.subItemColor, orDefault(p.colors?.itemColor, BLACK_CLR))}`} !important;
    }

    .${(p) => p.theme.prefixCls}-menu-submenu-arrow {
      color: ${(p) => isNotNullOrWhiteSpace(p.styleOnSubMenu) ? 'inherit' : `${orDefault(p.colors?.subItemColor, orDefault(p.colors?.itemColor, BLACK_CLR))}`} !important;
    }
  }
`;
