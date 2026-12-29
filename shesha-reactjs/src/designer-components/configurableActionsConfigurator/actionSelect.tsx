import { FC, ReactNode, useMemo } from 'react';
import { TreeSelect } from 'antd';
import { IConfigurableActionGroupDictionary } from '@/providers/configurableActionsDispatcher/models';
import { HelpTextPopover } from '@/components/helpTextPopover';

import { isDefined, isNotNullOrWhiteSpace } from '@/utils/nullables';

const getConfigurableActionFullName = (owner: string, name: string): string => {
  return owner
    ? `${owner}:${name}`
    : name;
};

interface IActionSelectProps {
  actions: IConfigurableActionGroupDictionary;
  value?: string | undefined;
  onChange?: ((newValue: string) => void) | undefined;
  readOnly?: boolean | undefined;
}
interface IActionSelectItem {
  title: string | ReactNode;
  value: string;
  displayText: string;
  children: IActionSelectItem[];
  selectable: boolean;
}

const treeStyles = {
  popup: {
    root: {
      maxHeight: 400,
      overflow: 'auto',
    },
  },
};

export const ActionSelect: FC<IActionSelectProps> = ({ value, onChange, actions, readOnly = false }) => {
  const treeData = useMemo<IActionSelectItem[]>(() => {
    const result: IActionSelectItem[] = [];

    for (const owner in actions) {
      if (!actions.hasOwnProperty(owner))
        continue;
      const ownerActions = actions[owner];
      if (!isDefined(ownerActions))
        continue;
      const ownerNodes: IActionSelectItem[] = [];

      // Sort actions by sortOrder (lower numbers first), then by name if sortOrder is not specified
      const sortedActions = [...ownerActions.actions].sort((a, b) => {
        const orderA = a.sortOrder ?? 999;
        const orderB = b.sortOrder ?? 999;
        if (orderA !== orderB) {
          return orderA - orderB;
        }
        // If sortOrder is the same, sort alphabetically by label/name
        const nameA = (a.label ?? a.name).toLowerCase();
        const nameB = (b.label ?? b.name).toLowerCase();
        return nameA.localeCompare(nameB);
      });

      sortedActions.forEach((action) => {
        const displayName = action.label ?? action.name;

        ownerNodes.push({
          title: (
            <div>
              <HelpTextPopover content={action.description}>
                {displayName}
              </HelpTextPopover>
            </div>
          ),
          displayText: `${ownerActions.ownerName}: ${displayName}`,
          value: getConfigurableActionFullName(owner, action.name),
          children: [],
          selectable: true,
        });
      });

      result.push({
        title: ownerActions.ownerName,
        value: owner,
        displayText: owner,
        children: ownerNodes,
        selectable: false,
      });
    }
    return result;
  }, [actions]);

  return (
    <TreeSelect
      disabled={readOnly}
      showSearch
      style={{
        width: '100%',
      }}
      {...(isNotNullOrWhiteSpace(value) ? { value } : {})}
      styles={treeStyles}
      size="small"
      placeholder="Please select"
      allowClear
      {...(isDefined(onChange) ? { onChange } : {})}
      treeNodeLabelProp="displayText"
      treeData={treeData}
    >
    </TreeSelect>
  );
};
