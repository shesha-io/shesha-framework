import { Tree } from 'antd';
import { DataNode } from 'antd/lib/tree';
import { FC, useMemo, useState, useEffect, ReactNode, Key } from 'react';
import * as React from 'react';
import { ItemInterface, ReactSortable } from 'react-sortablejs';
import { IPropertyMetadata, isPropertiesArray } from '@/interfaces/metadata';
import { TOOLBOX_DATA_ITEM_DROPPABLE_KEY } from '@/providers/form/models';
import { useFormDesigner } from '@/providers/formDesigner';
import { getIconByPropertyMetadata } from '@/utils/metadata';
import { useStyles } from '../styles/styles';
import { isDefined } from '@/utils/nullables';
import Sortable from 'sortablejs';
import { getDropContainerId } from '../containers/containerFrame';

interface IProps {
  items: IPropertyMetadata[];
  defaultExpandAll: boolean;
  searchText?: string;
}

type ToolboxDroppableDataItem = ItemInterface & {
  id: string;
  parent_id: string | null;
  type: string;
  metadata: IPropertyMetadata;
};
export const isToolboxDroppableDataItem = (item: ItemInterface | undefined): item is ToolboxDroppableDataItem => {
  return isDefined(item) && item['type'] === TOOLBOX_DATA_ITEM_DROPPABLE_KEY;
};

const getTreeData = (prop: IPropertyMetadata, onAddItem: (prop: IPropertyMetadata) => void): DataNodeWithMeta => {
  const node: DataNodeWithMeta = {
    key: prop.path,
    title: prop.label ?? prop.path,
    isLeaf: !isPropertiesArray(prop.properties) || prop.properties.length === 0,
    selectable: false,
    meta: prop,
  };
  node.children = isPropertiesArray(prop.properties) ? prop.properties.map<DataNodeWithMeta>((childProp) => getTreeData(childProp, onAddItem)) : [];

  onAddItem(prop);

  return node;
};

interface DataNodeWithMeta extends DataNode {
  meta: IPropertyMetadata;
}

interface NodesWithExpanded {
  nodes: DataNodeWithMeta[];
  expandedKeys: string[];
}

const DataSourceTree: FC<IProps> = ({ items, defaultExpandAll, searchText = "" }) => {
  const { styles } = useStyles();
  const [manuallyExpanded, setManuallyExpanded] = useState<Key[] | null>(null);
  const { startDraggingNewItem, endDraggingNewItem, dragOver } = useFormDesigner();
  const treeData = useMemo<NodesWithExpanded>(() => {
    const expanded: string[] = [];
    const nodes = items.map((item) =>
      getTreeData(item, (currentItem) => {
        expanded.push(currentItem.path);
      }),
    );

    return {
      nodes,
      expandedKeys: expanded,
    };
  }, [items]);

  useEffect(() => {
    if (defaultExpandAll) setManuallyExpanded(null);
  }, [defaultExpandAll]);

  const getTitle = (prop: IPropertyMetadata): ReactNode => {
    const { label, path } = prop;
    const displayName = label ?? path;
    const index = displayName.toLowerCase().indexOf(searchText);
    if (index === -1) return <span>{displayName}</span>;

    const beforeStr = displayName.substring(0, index);
    const str = displayName.substring(index, index + searchText.length);
    const afterStr = displayName.substring(index + searchText.length, displayName.length);
    return (
      <span>
        {beforeStr}
        <span className="site-tree-search-value">{str}</span>
        {afterStr}
      </span>
    );
  };

  const renderTitle = (node: DataNodeWithMeta): React.ReactNode => {
    const icon = getIconByPropertyMetadata(node.meta);

    const sortableItem: ToolboxDroppableDataItem = {
      id: node.meta.path,
      parent_id: null,
      type: TOOLBOX_DATA_ITEM_DROPPABLE_KEY,
      metadata: node.meta,
    };

    const onDragStart = (): void => {
      startDraggingNewItem();
    };

    // SortableJS reports moves to the list the item comes from
    const handleMove = (evt: Sortable.MoveEvent): boolean => {
      dragOver(getDropContainerId(evt));
      return true;
    };

    const onDragEnd = (): void => {
      endDraggingNewItem();
    };

    return (
      <ReactSortable
        list={[sortableItem]}
        setList={() => {
          /* nop*/
        }}
        group={{
          name: 'shared',
          pull: 'clone',
          put: false,
        }}
        sort={false}
        draggable={`.${styles.shaToolboxComponent}`}
        ghostClass={styles.shaComponentGhost}
        onStart={onDragStart}
        onMove={handleMove}
        onEnd={onDragEnd}
      >
        <div className={styles.shaToolboxComponent}>
          {icon}
          <div className={styles.shaComponentTitle}>{getTitle(node.meta)}</div>
        </div>
      </ReactSortable>
    );
  };

  return (
    <Tree<DataNodeWithMeta>
      className={styles.shaDatasourceTree}
      showIcon
      treeData={treeData.nodes}
      expandedKeys={defaultExpandAll && !Boolean(manuallyExpanded) ? treeData.expandedKeys : manuallyExpanded ?? []}
      onExpand={(expandedKeys) => {
        setManuallyExpanded(expandedKeys);
      }}
      draggable={false}
      selectable={false}
      titleRender={renderTitle}
    />
  );
};

export default DataSourceTree;
