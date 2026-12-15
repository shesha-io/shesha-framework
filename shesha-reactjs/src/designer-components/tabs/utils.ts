import { nanoid } from "@/utils/uuid";
import { ITabPaneProps, ITabsComponentProps } from "./models";
import { deepCopyViaJson } from "@/utils/object";
import { IStyleValue } from "@/providers/form/models";
import { BorderStyle } from "../_settings/utils/border/interfaces";
import { TabPlacement } from "antd/es/tabs";
import { DEFAULT_FONT_TYPE } from '@/designer-components/_settings/utils/font/utils';

const initialBorder: BorderStyle = { width: '1px', color: '#f0f0f0', style: 'solid' };

export const defaultStyles: IStyleValue = {
  font: {
    size: 14,
    weight: '500',
    type: DEFAULT_FONT_TYPE,
    color: '',
  },
  background: { type: 'color', color: '#FFFFFF' },
  dimensions: { width: 'auto', height: 'auto', minHeight: '0px', maxHeight: 'auto', minWidth: '0px', maxWidth: 'auto' },
  border: {
    border: {
      all: initialBorder,
      top: initialBorder,
      right: initialBorder,
      bottom: initialBorder,
      left: initialBorder,
    },
    radius: { all: 8, topLeft: 0, topRight: 0, bottomLeft: 0, bottomRight: 0 },
    radiusType: 'all',
    borderType: 'all',
  },
  shadow: { blurRadius: 0, color: 'rgba(0, 0, 0, 0.15)', offsetX: 0, offsetY: 0, spreadRadius: 0 },
  stylingBox: "{\"marginBottom\":\"5\",\"paddingLeft\":\"16\",\"paddingBottom\":\"16\",\"paddingTop\":\"16\",\"paddingRight\":\"16\"}",
};

export const defaultCardStyles: IStyleValue = {
  font: {
    size: 14,
    weight: '400',
    type: DEFAULT_FONT_TYPE,
    color: 'var(--primary-color)',
  },
  dimensions: { width: 'auto', height: 'auto', minHeight: '0px', maxHeight: 'auto', minWidth: '0px', maxWidth: 'auto' },
  background: { type: 'color', color: 'rgba(0,0,0,0.02)', repeat: 'repeat', size: 'cover', position: 'center' },
};

type TabSpacing = readonly [vertical: number, horizontal: number];

/** antd's tab padding (`cardPadding*`, `horizontalItemPadding*`, `verticalItemPadding`) for the default theme tokens. */
const antdTabPadding = (tabType: ITabsComponentProps['tabType'], tabPosition: ITabsComponentProps['tabPosition'], size: ITabsComponentProps['size']): TabSpacing => {
  if ((tabType ?? 'card') === 'card')
    return size === 'small' ? [4, 8] : size === 'large' ? [11, 16] : [8, 16];
  if (tabPosition === 'left' || tabPosition === 'right') return [8, 24];
  return size === 'small' ? [8, 0] : size === 'large' ? [16, 0] : [12, 0];
};

/**
 * Card style pinned on tabs created before the tab cards followed the theme's Layout Components header, so they
 * keep their look whatever the theme says: the default card font, background and dimensions, the border of the
 * tabs themselves and antd's padding. The tabs' own Card Styles go over it.
 */
export const legacyCardStyles = (model: ITabsComponentProps, device: IStyleValue & { tabPosition?: ITabsComponentProps['tabPosition'] } | undefined): IStyleValue => {
  const [vertical, horizontal] = antdTabPadding(model.tabType, device?.tabPosition ?? model.tabPosition, model.size);
  return {
    ...deepCopyViaJson(defaultCardStyles),
    border: deepCopyViaJson(device?.border ?? model.border ?? defaultStyles.border),
    stylingBoxJson: { _type: 'styleBox', paddingTop: `${vertical}`, paddingBottom: `${vertical}`, paddingLeft: `${horizontal}`, paddingRight: `${horizontal}` },
  };
};

export const onAddNewItem = (items: ITabPaneProps[]): ITabPaneProps => {
  const count = items.length;
  const id = nanoid();
  const buttonProps: ITabPaneProps = {
    id: id,
    name: `Tab${count + 1}`,
    key: id,
    title: `Tab ${count + 1}`,
    editMode: 'inherited',
    visible: true,
    components: [],
  };

  return buttonProps;
};

export const tabPosition2TabPlacement = (tabPosition: 'left' | 'right' | 'top' | 'bottom' | undefined): TabPlacement | undefined => {
  switch (tabPosition) {
    case 'top':
      return 'top';
    case 'bottom':
      return 'bottom';
    case 'left':
      return 'start';
    case 'right':
      return 'end';
    default:
      return undefined;
  }
};
