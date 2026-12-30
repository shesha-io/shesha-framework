import { ConfigurableComponentRenderer } from "@/components/configurableComponentRenderer";
import LayoutMenu from "@/components/menu";
import { ILayoutColor } from "@/components/menu/model";
import { IConfigurableFormComponent, IToolboxComponent } from "@/interfaces/formDesigner";
import { IConfigurableComponentContext } from '@/providers/configurableComponent/contexts';
import { getStyle } from "@/providers/form/utils";
import { useFormData } from "@/providers/formContext";
import { IConfigurableMainMenu, useMainMenu } from "@/providers/mainMenu";
import { filterObjFromKeys } from "@/utils";
import { EditOutlined, MenuUnfoldOutlined } from "@ant-design/icons";
import { ItemType } from "antd/es/menu/interface";
import { CSSProperties, useMemo } from 'react';
import * as React from 'react';
import { migratePrevStyles } from "../_common-migrations/migrateStyles";
import Editor from "./modal";
import { getSettings } from "./settings";
import { defaultStyles } from "./utils";
import { withFontFallback } from '@/designer-components/_settings/utils/font/utils';

import { isDefined, isNotEmpty, isNotNullOrWhiteSpace, undefinedIfEmpty } from '@/utils/nullables';

interface IMenuListProps extends IConfigurableFormComponent, ILayoutColor {
  items?: ItemType[];
  menuOverflow?: "dropdown" | "menu" | "scroll";
  fontSize?: string;
  gap?: string;
  height?: string;
  containerStyle?: string;
  styleOnHover?: string;
  styleOnSelected?: string;
  styleOnSubMenu?: string;
  width?: string;
}

type MenuOverflowValue = "dropdown" | "menu" | "scroll";

const resolveMenuOverflow = (
  value: MenuOverflowValue | string | undefined,
): "dropdown" | "menu" | "scroll" => {
  if (value === "dropdown" || value === "menu" || value === "scroll") {
    return value;
  }

  return "dropdown";
};

const MenuListComponent: IToolboxComponent<IMenuListProps> = {
  type: "menuList",
  name: "Menu List",
  isInput: false,
  isOutput: false,
  preserveDimensionsInDesigner: true,
  icon: <MenuUnfoldOutlined />,
  Factory: ({ model }) => {
    const { data } = useFormData();
    const { loadedMenu, changeMainMenu, saveMainMenu } = useMainMenu();

    const context: IConfigurableComponentContext<IConfigurableMainMenu> = {
      settings: loadedMenu,
      load: () => { /* do nothing */ },
      save: (settings: IConfigurableMainMenu) =>
        saveMainMenu({ ...loadedMenu, ...settings }).then(() => {
          changeMainMenu({ ...loadedMenu, ...settings });
        }),
      setIsInProgressFlag: () => { /* do nothing */ },
      setSucceededFlag: () => { /* do nothing */ },
      setFailedFlag: () => { /* do nothing */ },
      setActionedFlag: () => { /* do nothing */ },
      resetIsInProgressFlag: () => { /* do nothing */ },
      resetSucceededFlag: () => { /* do nothing */ },
      resetFailedFlag: () => { /* do nothing */ },
      resetActionedFlag: () => { /* do nothing */ },
      resetAllFlag: () => { /* do nothing */ },
    };

    const fontSize = undefinedIfEmpty(model.font?.size) ?? undefinedIfEmpty(model.fontSize) ?? ("14");
    const gap = Number(undefinedIfEmpty(model.gap) ?? ("12"));
    const height = Number(undefinedIfEmpty(model.height) ?? ("6"));
    const dropdownPadding = `${gap}px`;

    // Normalize width: if no unit provided, append 'px'
    const rawWidth = (undefinedIfEmpty(model.dimensions?.width) ?? undefinedIfEmpty(model.width) ?? ("500px")).toString().trim();
    const width = /^\d+(\.\d+)?$/.test(rawWidth) ? `${rawWidth}px` : rawWidth;

    const colors: ILayoutColor = {
      ...filterObjFromKeys(model, [
        "selectedItemColor",
        "selectedItemBackground",
        "itemColor",
        "itemBackground",
        "hoverItemColor",
        "hoverItemBackground",
        "subItemColor",
        "subItemBackground",
      ]),
      itemBackground: undefinedIfEmpty(model.itemBackground) ?? ('white'),
      itemColor: undefinedIfEmpty(model.itemColor) ?? (model.font?.color),
    };

    const finalContainerStyle = useMemo(() => {
      const computedStyle = {
        ...model.allStyles?.dimensionsStyles,
        ...model.allStyles?.borderStyles,
        ...model.allStyles?.backgroundStyles,
        ...model.allStyles?.shadowStyles,
        ...(isNotNullOrWhiteSpace(model.containerStyle) ? getStyle(model.containerStyle, data) : {}),
      };

      // Set default background color if not defined
      if (!isDefined(computedStyle.backgroundColor) && !isDefined(computedStyle.background)) {
        computedStyle.backgroundColor = 'transparent';
      }

      // Ensure overflow is visible to show borders
      computedStyle.overflow = 'visible';

      // Convert height to minHeight to allow container to grow for borders
      if (isDefined(computedStyle.height)) {
        computedStyle.minHeight = computedStyle.height;
        delete computedStyle.height;
      }

      return computedStyle;
    }, [model.allStyles, model.containerStyle, data]);

    const finalItemStyle = useMemo(() => {
      // Only use custom styles for items, not all computed styles
      return isNotNullOrWhiteSpace(model.style) ? getStyle(model.style, data) : undefined;
    }, [model.style, data]);

    const finalFontStyles = useMemo(() => {
      return {
        fontSize: isNotEmpty(model.font?.size) ? `${model.font.size}px` : `${fontSize}px`,
        fontFamily: withFontFallback(model.font?.type),
        fontWeight: model.font?.weight as CSSProperties['fontWeight'],
        color: model.font?.color,
        textAlign: model.font?.align as CSSProperties['textAlign'],
      };
    }, [model.font, fontSize]);

    if (model.hidden === true) return null;

    return (
      <ConfigurableComponentRenderer
        canConfigure={true}
        contextAccessor={() => context}
        settingsEditor={{ render: Editor }}
      >
        {(componentState, BlockOverlay) => {
          return (
            <div className={`sidebar ${componentState.wrapperClassName}`} style={{ overflow: 'visible' }}>
              <BlockOverlay>
                <EditOutlined className="sha-configurable-sidemenu-button-wrapper" />
              </BlockOverlay>
              <LayoutMenu
                colors={colors}
                fontSize={typeof fontSize === 'string' ? fontSize : String(fontSize)}
                padding={{ x: gap, y: height }}
                dropdownPadding={dropdownPadding}
                style={{
                  ...finalContainerStyle,
                  ...finalFontStyles,
                  width: width,
                } as React.CSSProperties}
                itemStyle={finalItemStyle}
                styleOnHover={getStyle(model.styleOnHover, data)}
                styleOnSelected={getStyle(model.styleOnSelected, data)}
                styleOnSubMenu={getStyle(model.styleOnSubMenu, data)}
                overflow={resolveMenuOverflow(model.menuOverflow)}
                width={width}
                fontStyles={finalFontStyles as React.CSSProperties}
                menuId={model.id}
              />
            </div>
          );
        }}
      </ConfigurableComponentRenderer>
    );
  },
  settingsFormMarkup: getSettings,

  migrator: (m) => m
    .add<IMenuListProps>(0, (prev) => ({
      ...migratePrevStyles(prev, defaultStyles()),
    }))
    .add<IMenuListProps>(1, (prev) => {
      const isValidOverflow = (value: unknown): value is MenuOverflowValue =>
        value === 'dropdown' || value === 'menu' || value === 'scroll';

      const overflow = isValidOverflow(prev.menuOverflow)
        ? prev.menuOverflow
        : isValidOverflow(prev.overflow)
          ? prev.overflow
          : undefined;

      return {
        ...prev,
        menuOverflow: overflow ?? 'dropdown',
      };
    }),
};

export default MenuListComponent;
