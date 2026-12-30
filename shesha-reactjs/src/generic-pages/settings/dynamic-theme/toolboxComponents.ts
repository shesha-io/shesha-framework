/**
 * Component hierarchy structure for the Components Settings screen
 * Maps component categories to individual component types
 * Used to build the navigation menu for component appearance settings
 */

import * as React from 'react';
import { getToolboxComponents } from "@/providers/form/defaults/toolboxComponents";

import { isDefined } from '@/utils/nullables';

export interface IMenuItem {
  key: string;
  title: string;
  icon?: React.ReactNode;
  type?: string; // The actual component type identifier (e.g., 'button', 'textField')
  children?: IMenuItem[];
}

// Lazy initialization to avoid circular dependency
let cachedMenuItems: IMenuItem[] | null = null;

const buildComponentItems = (): IMenuItem[] => {
  const toolboxComponents = getToolboxComponents(false, undefined);

  return toolboxComponents
    .filter((group) => group.visible !== false)
    .map((componentGroup) => ({
      key: componentGroup.name,
      title: componentGroup.name,
      children: componentGroup.components
        // An explicit showInThemeEditor: true keeps a component themeable even when it is hidden from the toolbox
        .filter((component) => component.showInThemeEditor === true || (component.showInThemeEditor !== false && component.isHidden !== true))
        .map((component) => ({
          key: component.type,
          title: component.name,
          type: component.type,
          icon: component.icon,
        })),
    }));
};

export const getMenuItems = (): IMenuItem[] => {
  if (!isDefined(cachedMenuItems)) {
    cachedMenuItems = buildComponentItems();
  }
  return cachedMenuItems;
};

/**
 * Find a component node by its key in the component hierarchy
 */
export const findComponentNode = (key: string, items?: IMenuItem[]): IMenuItem | null => {
  const searchItems = items ?? getMenuItems();
  for (const node of searchItems) {
    if (node.key === key) return node;
    if (isDefined(node.children)) {
      const found = findComponentNode(key, node.children);
      if (isDefined(found)) return found;
    }
  }
  return null;
};
