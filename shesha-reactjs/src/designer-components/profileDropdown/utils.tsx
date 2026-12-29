import { ShaIcon, IconType } from '@/components/shaIcon';
import { IConfigurableActionConfiguration } from '@/interfaces/configurableAction';
import {
  ButtonGroupItemProps,
  IButtonGroup,
  isGroup,
  isButtonItem,
} from '@/providers/buttonGroupConfigurator/models';
import { IFullAuditedEntity } from '@/publicJsApis/apis/entities';
import { isDefined, isNotEmpty } from '@/utils/nullables';
import { ItemType } from 'antd/es/menu/interface';
import { Fragment } from 'react';

type ItemVisibilityFunc = (item: ButtonGroupItemProps) => boolean;

const filterVisibleItems = (
  items: ButtonGroupItemProps[] = [],
  visibilityChecker: ItemVisibilityFunc,
): ButtonGroupItemProps[] => {
  return items.reduce<ButtonGroupItemProps[]>((acc, item) => {
    if (!visibilityChecker(item)) {
      return acc;
    }

    if (isGroup(item)) {
      const filteredChildren = isDefined(item.childItems)
        ? filterVisibleItems(item.childItems, visibilityChecker)
        : undefined;

      acc.push({ ...item, childItems: filteredChildren });
      return acc;
    }

    acc.push(item);
    return acc;
  }, []);
};

export const getMenuItem = (
  items: ButtonGroupItemProps[] = [],
  execute: (payload: IConfigurableActionConfiguration, dynamicItem?: IFullAuditedEntity) => void,
  visibilityChecker?: ItemVisibilityFunc,
): ItemType[] => {
  // Filter items based on visibility if checker is provided
  const visibleItems = isDefined(visibilityChecker) ? filterVisibleItems(items, visibilityChecker) : items;

  return visibleItems.map((item) => {
    const { id, icon, label } = item;
    const childItems = isGroup(item) ? (item as IButtonGroup).childItems : undefined;
    const dynamicItem = isButtonItem(item) ? item.dynamicItem : undefined;

    return {
      key: id,
      label: (
        <Fragment>
          {isNotEmpty(icon) ? (<ShaIcon iconName={icon as IconType} />) : icon} {label}
        </Fragment>
      ),
      children: isDefined(childItems) ? getMenuItem(childItems, execute, visibilityChecker) : undefined,
      onClick: () => isButtonItem(item) && isDefined(item.actionConfiguration) ? execute(item.actionConfiguration, dynamicItem) : undefined,
    };
  });
};
