import { useLayoutEffect } from 'react';
import { ILayoutColor } from './model';
import { convertJsonToCss, convertJsonToCssWithImportant } from '@/utils';

import { isDefined, isNotNullOrWhiteSpace, undefinedIfEmpty } from '@/utils/nullables';

interface UseHorizontalMenuDropdownStylesProps {
  menuId?: string | undefined;
  colors?: ILayoutColor | undefined;
  padding?: string | undefined;
  fontStyles?: React.CSSProperties | undefined;
  itemStyle?: React.CSSProperties | undefined;
  styleOnHover?: React.CSSProperties | undefined;
  styleOnSelected?: React.CSSProperties | undefined;
  styleOnSubMenu?: React.CSSProperties | undefined;
  menuItemStyle?: React.CSSProperties | undefined;
}

const BLACK_CLR = "#000000e0";

export const useHorizontalMenuDropdownStyles = ({
  menuId,
  colors,
  padding,
  fontStyles,
  itemStyle,
  styleOnHover,
  styleOnSelected,
  styleOnSubMenu,
  menuItemStyle,
}: UseHorizontalMenuDropdownStylesProps): void => {
  useLayoutEffect(() => {
    if (!isNotNullOrWhiteSpace(menuId)) return;

    const styleId = `horizontal-menu-dropdown-styles-${menuId}`;

    const existingStyle = document.getElementById(styleId);
    if (isDefined(existingStyle)) {
      existingStyle.remove();
    }

    const customStyleOnHover = convertJsonToCssWithImportant(styleOnHover);
    const customStyleOnSelected = convertJsonToCssWithImportant(styleOnSelected);
    const customStyleOnSubMenu = convertJsonToCssWithImportant(styleOnSubMenu);
    const customMenuItemStyle = convertJsonToCss(menuItemStyle);

    const styleElement = document.createElement('style');
    styleElement.id = styleId;
    styleElement.textContent = `
      /* Dropdown styles for horizontalMenu-${menuId} */
      .horizontal-menu-${menuId}-dropdown .ant-menu {
        border: none;
        font-family: ${fontStyles?.fontFamily} !important;
        font-weight: ${fontStyles?.fontWeight} !important;
        text-align: ${fontStyles?.textAlign} !important;
        min-width: 200px !important;
        max-width: 400px !important;
        width: 200px !important;
        ${isNotNullOrWhiteSpace(colors?.subItemBackground) ? `background: ${colors.subItemBackground} !important;` : ''}
      }

      .horizontal-menu-${menuId}-dropdown .ant-menu .ant-menu-item {
        font-family: ${fontStyles?.fontFamily} !important;
        font-weight: ${fontStyles?.fontWeight} !important;
        text-align: ${fontStyles?.textAlign} !important;
        color: ${undefinedIfEmpty(colors?.subItemColor) ?? (BLACK_CLR)};
        ${isNotNullOrWhiteSpace(colors?.subItemBackground) ? `background: ${colors.subItemBackground};` : ''}
        ${undefinedIfEmpty(customMenuItemStyle) ?? ('')}
        ${undefinedIfEmpty(customStyleOnSubMenu) ?? ('')}
      }

      .horizontal-menu-${menuId}-dropdown .ant-menu .ant-menu-item .anticon {
        margin-right: 10px !important;
        margin-left: 0 !important;
        color: ${isNotNullOrWhiteSpace(customStyleOnSubMenu) ? 'inherit' : 'currentColor'};
      }

      .horizontal-menu-${menuId}-dropdown .ant-menu .ant-menu-item:hover,
      .horizontal-menu-${menuId}-dropdown .ant-menu-item:hover {
        color: ${undefinedIfEmpty(colors?.hoverItemColor) ?? (BLACK_CLR)} !important;
        background: ${undefinedIfEmpty(colors?.hoverItemBackground) ?? ('white')} !important;
        ${undefinedIfEmpty(customStyleOnHover) ?? ('')}
      }

      /* Menu labels are wrapped in <Link>/<a> with class .nav-links-renderer.
         Anchors don't inherit color by default — force inherit so the visible text always
         picks up whatever color is on the parent .ant-menu-item (base, hover, or custom
         styleOnHover overrides). */
      .horizontal-menu-${menuId}-dropdown .ant-menu .ant-menu-item a,
      .horizontal-menu-${menuId}-dropdown .ant-menu .ant-menu-item .nav-links-renderer,
      .horizontal-menu-${menuId}-dropdown .ant-menu-item a,
      .horizontal-menu-${menuId}-dropdown .ant-menu-item .nav-links-renderer {
        color: inherit !important;
      }

      .horizontal-menu-${menuId}-dropdown .ant-menu .ant-menu-item:hover .anticon,
      .horizontal-menu-${menuId}-dropdown .ant-menu-item:hover .anticon {
        ${!isNotNullOrWhiteSpace(customStyleOnHover) ? `color: ${undefinedIfEmpty(colors?.hoverItemColor) ?? (BLACK_CLR)} !important;` : ''}
      }

      .horizontal-menu-${menuId}-dropdown .ant-menu .ant-menu-item.ant-menu-item-selected {
        color: ${undefinedIfEmpty(colors?.selectedItemColor) ?? (BLACK_CLR)} !important;
        background: ${undefinedIfEmpty(colors?.selectedItemBackground) ?? ('white')} !important;
        ${undefinedIfEmpty(customStyleOnSelected) ?? ('')}
      }

      .horizontal-menu-${menuId}-dropdown .ant-menu .ant-menu-submenu .ant-menu-submenu-title {
        font-family: ${fontStyles?.fontFamily} !important;
        font-weight: ${fontStyles?.fontWeight} !important;
        text-align: ${fontStyles?.textAlign} !important;
        color: ${undefinedIfEmpty(colors?.subItemColor) ?? (BLACK_CLR)};
        ${isNotNullOrWhiteSpace(colors?.subItemBackground) ? `background: ${colors.subItemBackground};` : ''}
        ${undefinedIfEmpty(customMenuItemStyle) ?? ('')}
        ${undefinedIfEmpty(customStyleOnSubMenu) ?? ('')}
      }

      .horizontal-menu-${menuId}-dropdown .ant-menu .ant-menu-submenu .ant-menu-submenu-title .anticon {
        margin-right: 10px !important;
        margin-left: 0 !important;
        color: ${isNotNullOrWhiteSpace(customStyleOnSubMenu) ? 'inherit' : 'currentColor'};
      }

      .horizontal-menu-${menuId}-dropdown .ant-menu .ant-menu-submenu .ant-menu-submenu-title .ant-menu-submenu-arrow {
        color: ${isNotNullOrWhiteSpace(customStyleOnSubMenu) ? 'inherit' : `${undefinedIfEmpty(colors?.subItemColor) ?? (BLACK_CLR)}`} !important;
      }

      .horizontal-menu-${menuId}-dropdown .ant-menu .ant-menu-submenu .ant-menu-submenu-title:hover {
        color: ${undefinedIfEmpty(colors?.hoverItemColor) ?? (BLACK_CLR)} !important;
        background: ${undefinedIfEmpty(colors?.hoverItemBackground) ?? ('white')} !important;
        ${undefinedIfEmpty(customStyleOnHover) ?? ('')}
      }

      .horizontal-menu-${menuId}-dropdown .ant-menu .ant-menu-submenu .ant-menu-submenu-title a,
      .horizontal-menu-${menuId}-dropdown .ant-menu .ant-menu-submenu .ant-menu-submenu-title .nav-links-renderer {
        color: inherit !important;
      }

      .horizontal-menu-${menuId}-dropdown .ant-menu .ant-menu-submenu .ant-menu-submenu-title:hover .anticon {
        ${!isNotNullOrWhiteSpace(customStyleOnHover) ? `color: ${undefinedIfEmpty(colors?.hoverItemColor) ?? (BLACK_CLR)} !important;` : ''}
      }

      .horizontal-menu-${menuId}-dropdown .ant-menu .ant-menu-submenu .ant-menu-submenu-title:hover .ant-menu-submenu-arrow {
        ${!isNotNullOrWhiteSpace(customStyleOnHover) ? `color: ${undefinedIfEmpty(colors?.hoverItemColor) ?? (BLACK_CLR)} !important;` : ''}
      }

      .horizontal-menu-${menuId}-dropdown .ant-menu .ant-menu-submenu.ant-menu-submenu-selected .ant-menu-submenu-title {
        color: ${undefinedIfEmpty(colors?.selectedItemColor) ?? (BLACK_CLR)} !important;
        background: ${undefinedIfEmpty(colors?.selectedItemBackground) ?? ('white')} !important;
        ${undefinedIfEmpty(customStyleOnSelected) ?? ('')}
      }

      .horizontal-menu-${menuId}-dropdown .ant-menu .ant-menu-item-active {
        color: ${undefinedIfEmpty(colors?.hoverItemColor) ?? (BLACK_CLR)};
        background: ${undefinedIfEmpty(colors?.hoverItemBackground) ?? ('white')} !important;
        ${undefinedIfEmpty(customStyleOnHover) ?? ('')}
      }

      .horizontal-menu-${menuId}-dropdown .ant-menu .ant-menu-item-active .anticon {
        ${!isNotNullOrWhiteSpace(customStyleOnHover) ? `color: ${undefinedIfEmpty(colors?.hoverItemColor) ?? (BLACK_CLR)};` : ''}
      }

      .horizontal-menu-${menuId}-dropdown .ant-menu .ant-menu-submenu-active .ant-menu-submenu-title {
        color: ${undefinedIfEmpty(colors?.hoverItemColor) ?? (BLACK_CLR)};
        background: ${undefinedIfEmpty(colors?.hoverItemBackground) ?? ('white')} !important;
        ${undefinedIfEmpty(customStyleOnHover) ?? ('')}
      }

      .horizontal-menu-${menuId}-dropdown .ant-menu .ant-menu-submenu-active .ant-menu-submenu-title .anticon {
        ${!isNotNullOrWhiteSpace(customStyleOnHover) ? `color: ${undefinedIfEmpty(colors?.hoverItemColor) ?? (BLACK_CLR)};` : ''}
      }

    `;

    document.head.appendChild(styleElement);

    // Add global styles for nested submenu popups
    const nestedStyleId = `horizontal-menu-nested-dropdown-styles-${menuId}`;
    const existingNestedStyle = document.getElementById(nestedStyleId);
    if (isDefined(existingNestedStyle)) {
      existingNestedStyle.remove();
    }

    const nestedStyleElement = document.createElement('style');
    nestedStyleElement.id = nestedStyleId;
    nestedStyleElement.textContent = `
      /* Standardize nested submenu popup widths for this menu */
      .horizontal-menu-${menuId}-dropdown.ant-menu-submenu-popup .ant-menu {
        min-width: 200px !important;
        max-width: 400px !important;
        width: 200px !important;
      }

      /* Leaf items (without children) in submenu popups */
      .horizontal-menu-${menuId}-dropdown.ant-menu-submenu-popup .ant-menu-item {
        font-family: ${fontStyles?.fontFamily} !important;
        font-weight: ${fontStyles?.fontWeight} !important;
        text-align: ${fontStyles?.textAlign} !important;
        color: ${undefinedIfEmpty(colors?.subItemColor) ?? (BLACK_CLR)};
        ${isNotNullOrWhiteSpace(colors?.subItemBackground) ? `background: ${colors.subItemBackground};` : ''}
        ${undefinedIfEmpty(customMenuItemStyle) ?? ('')}
        ${undefinedIfEmpty(customStyleOnSubMenu) ?? ('')}
      }

      .horizontal-menu-${menuId}-dropdown.ant-menu-submenu-popup .ant-menu-item .anticon {
        margin-right: 10px !important;
        margin-left: 0 !important;
        color: ${isNotNullOrWhiteSpace(customStyleOnSubMenu) ? 'inherit' : 'currentColor'};
      }

      .horizontal-menu-${menuId}-dropdown.ant-menu-submenu-popup .ant-menu-item:hover {
        color: ${undefinedIfEmpty(colors?.hoverItemColor) ?? (BLACK_CLR)} !important;
        background: ${undefinedIfEmpty(colors?.hoverItemBackground) ?? ('white')} !important;
        ${undefinedIfEmpty(customStyleOnHover) ?? ('')}
      }

      .horizontal-menu-${menuId}-dropdown.ant-menu-submenu-popup .ant-menu-item a,
      .horizontal-menu-${menuId}-dropdown.ant-menu-submenu-popup .ant-menu-item .nav-links-renderer {
        color: inherit !important;
      }

      .horizontal-menu-${menuId}-dropdown.ant-menu-submenu-popup .ant-menu-item:hover .anticon {
        ${!isNotNullOrWhiteSpace(customStyleOnHover) ? `color: ${undefinedIfEmpty(colors?.hoverItemColor) ?? (BLACK_CLR)} !important;` : ''}
      }

      .horizontal-menu-${menuId}-dropdown.ant-menu-submenu-popup .ant-menu-item.ant-menu-item-selected {
        color: ${undefinedIfEmpty(colors?.selectedItemColor) ?? (BLACK_CLR)} !important;
        background: ${undefinedIfEmpty(colors?.selectedItemBackground) ?? ('white')} !important;
        ${undefinedIfEmpty(customStyleOnSelected) ?? ('')}
      }

      /* Submenu items (with children) in submenu popups */
      .horizontal-menu-${menuId}-dropdown.ant-menu-submenu-popup .ant-menu-submenu .ant-menu-submenu-title {
        font-family: ${fontStyles?.fontFamily} !important;
        font-weight: ${fontStyles?.fontWeight} !important;
        text-align: ${fontStyles?.textAlign} !important;
        color: ${undefinedIfEmpty(colors?.subItemColor) ?? (BLACK_CLR)};
        ${isNotNullOrWhiteSpace(colors?.subItemBackground) ? `background: ${colors.subItemBackground};` : ''}
        ${undefinedIfEmpty(customMenuItemStyle) ?? ('')}
        ${undefinedIfEmpty(customStyleOnSubMenu) ?? ('')}
      }

      .horizontal-menu-${menuId}-dropdown.ant-menu-submenu-popup .ant-menu-submenu .ant-menu-submenu-title .anticon {
        margin-right: 10px !important;
        margin-left: 0 !important;
        color: ${isNotNullOrWhiteSpace(customStyleOnSubMenu) ? 'inherit' : 'currentColor'};
      }

      .horizontal-menu-${menuId}-dropdown.ant-menu-submenu-popup .ant-menu-submenu .ant-menu-submenu-title .ant-menu-submenu-arrow {
        color: ${isNotNullOrWhiteSpace(customStyleOnSubMenu) ? 'inherit' : `${undefinedIfEmpty(colors?.subItemColor) ?? (BLACK_CLR)}`} !important;
      }

      .horizontal-menu-${menuId}-dropdown.ant-menu-submenu-popup .ant-menu-submenu .ant-menu-submenu-title:hover {
        color: ${undefinedIfEmpty(colors?.hoverItemColor) ?? (BLACK_CLR)} !important;
        background: ${undefinedIfEmpty(colors?.hoverItemBackground) ?? ('white')} !important;
        ${undefinedIfEmpty(customStyleOnHover) ?? ('')}
      }

      .horizontal-menu-${menuId}-dropdown.ant-menu-submenu-popup .ant-menu-submenu .ant-menu-submenu-title a,
      .horizontal-menu-${menuId}-dropdown.ant-menu-submenu-popup .ant-menu-submenu .ant-menu-submenu-title .nav-links-renderer {
        color: inherit !important;
      }

      .horizontal-menu-${menuId}-dropdown.ant-menu-submenu-popup .ant-menu-submenu .ant-menu-submenu-title:hover .anticon {
        ${!isNotNullOrWhiteSpace(customStyleOnHover) ? `color: ${undefinedIfEmpty(colors?.hoverItemColor) ?? (BLACK_CLR)} !important;` : ''}
      }

      .horizontal-menu-${menuId}-dropdown.ant-menu-submenu-popup .ant-menu-submenu .ant-menu-submenu-title:hover .ant-menu-submenu-arrow {
        ${!isNotNullOrWhiteSpace(customStyleOnHover) ? `color: ${undefinedIfEmpty(colors?.hoverItemColor) ?? (BLACK_CLR)} !important;` : ''}
      }

      .horizontal-menu-${menuId}-dropdown.ant-menu-submenu-popup .ant-menu-submenu.ant-menu-submenu-selected .ant-menu-submenu-title {
        color: ${undefinedIfEmpty(colors?.selectedItemColor) ?? (BLACK_CLR)} !important;
        background: ${undefinedIfEmpty(colors?.selectedItemBackground) ?? ('white')} !important;
        ${undefinedIfEmpty(customStyleOnSelected) ?? ('')}
      }
    `;

    document.head.appendChild(nestedStyleElement);

    return () => {
      const styleElement = document.getElementById(styleId);
      if (isDefined(styleElement)) {
        styleElement.remove();
      }
      const nestedStyleElement = document.getElementById(nestedStyleId);
      if (isDefined(nestedStyleElement)) {
        nestedStyleElement.remove();
      }
    };
  }, [menuId, colors, padding, fontStyles, itemStyle, styleOnHover, styleOnSelected, styleOnSubMenu, menuItemStyle]);
};
