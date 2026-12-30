/* eslint @typescript-eslint/strict-boolean-expressions: "error" */
import { DateDisplay } from '@/components/dateDisplay';
import { isConfigItemTreeNode, ITEM_TYPES, TreeNode } from '@/configuration-studio/models';
import { useIsDevMode } from '@/hooks/useIsDevMode';
import { Popover, Typography } from 'antd';
import { Fragment, FC, PropsWithChildren, ReactNode, useMemo } from 'react';
import { NodeIndicator } from './nodeIndicators';
import { gray } from '@ant-design/colors';
import { useCsTreeDnd } from '@/configuration-studio/cs/hooks';
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';
import { isNonEmptyArray } from '@/utils/array';

const { Text } = Typography;

const ITEM_TYPE_FRIENDLY_NAMES: Record<string, string> = {
  [ITEM_TYPES.FORM]: 'Form',
  [ITEM_TYPES.ROLE]: 'Role',
  [ITEM_TYPES.ENTITY]: 'Entity',
  [ITEM_TYPES.PERMISSION]: 'Permission',
  [ITEM_TYPES.REFLIST]: 'Reference list',
  [ITEM_TYPES.SETTING]: 'Setting',
  [ITEM_TYPES.NOTIFICATION]: 'Notification',
  [ITEM_TYPES.NOTIFICATION_CHANNEL]: 'Notification channel',
  [ITEM_TYPES.PERMISSION_SCOPE_PARAM]: 'Permission Scope Parameter',
};

const getItemTypeFriendlyName = (itemType: string): string =>
  ITEM_TYPE_FRIENDLY_NAMES[itemType] ??
  itemType.charAt(0).toUpperCase() + itemType.slice(1).replace(/-/g, ' ');

export interface ICsTreeNodeProps extends PropsWithChildren {
  node: TreeNode;
}

type LabelValueItem = {
  label: string;
  value?: ReactNode;
};

type LabelValueOrNode = LabelValueItem | ReactNode;

const isLabelValueItem = (item: LabelValueOrNode): item is LabelValueItem => isDefined(item) && typeof (item) === "object" &&
  "label" in item && typeof (item.label) === 'string' && "value" in item && isDefined(item.value);

type LabelValueProps = {
  data: LabelValueItem;
};
const LabelValue: FC<LabelValueProps> = ({ data }) => {
  return (
    <div>
      <Text strong>{data.label}: </Text>
      <Text type="secondary">{data.value}</Text>
    </div>
  );
};

const GRAY_OUT_STYLE = { color: gray.primary };

const getNodeTitle = (node: TreeNode): string | undefined => {
  return isConfigItemTreeNode(node) && !isNullOrWhiteSpace(node.applicationName)
    ? `Application: ${node.applicationName}`
    : undefined;
};

const getPopoverItems = (node: TreeNode, isDevMode: boolean): LabelValueOrNode[] => {
  const result: LabelValueOrNode[] = [];
  if (!isConfigItemTreeNode(node))
    return result;

  if (isDevMode)
    result.push({ label: 'Id', value: <Typography.Text copyable>{node.id}</Typography.Text> });

  if (!isNullOrWhiteSpace(node.applicationName))
    result.push({ label: 'Application', value: node.applicationName });

  if (node.flags.isExposed)
    result.push({ label: 'Exposed from', value: node.baseModule });
  if (!isNullOrWhiteSpace(node.description))
    result.push({ label: 'Description', value: node.description });
  if (node.flags.isUpdated) {
    const typeName = getItemTypeFriendlyName(node.itemType);
    const modUser = node.lastModifierUser;
    const modTime = node.lastModificationTime;
    if (!isNullOrWhiteSpace(modUser) && !isNullOrWhiteSpace(modTime)) {
      result.push(
        <div>
          {typeName} was last updated by {modUser} on{' '}
          <DateDisplay format="MMMM D, YYYY">{modTime}</DateDisplay> at{' '}
          <DateDisplay format="h:mm A">{modTime}</DateDisplay>
        </div>,
      );
    } else if (!isNullOrWhiteSpace(modUser)) {
      result.push(<div>{typeName} was last updated by {modUser}</div>);
    } else if (!isNullOrWhiteSpace(modTime)) {
      result.push(
        <div>
          {typeName} was last updated on{' '}
          <DateDisplay format="MMMM D, YYYY">{modTime}</DateDisplay> at{' '}
          <DateDisplay format="h:mm A">{modTime}</DateDisplay>
        </div>,
      );
    } else {
      result.push(<div>{typeName} has manual changes</div>);
    }
  } else {
    const modUser = node.lastModifierUser;
    const modTime = node.lastModificationTime;
    if (!isNullOrWhiteSpace(modUser) && !isNullOrWhiteSpace(modTime)) {
      const typeName = getItemTypeFriendlyName(node.itemType);
      result.push(
        <div>
          {typeName} was last updated by {modUser} on{' '}
          <DateDisplay format="MMMM D, YYYY">{modTime}</DateDisplay> at{' '}
          <DateDisplay format="h:mm A">{modTime}</DateDisplay>
        </div>,
      );
    }
  }

  return result;
};

export const CsTreeNode: FC<ICsTreeNodeProps> = ({ node, children }) => {
  const isDevMode = useIsDevMode();
  const { isDragging } = useCsTreeDnd();

  const popoverContent = useMemo<ReactNode>(() => {
    const items = getPopoverItems(node, isDevMode);
    return isNonEmptyArray(items)
      ? (
        <div>
          {items.map((item) => {
            const itemKey = isLabelValueItem(item) ? `label-${item.label}` : 'meta-info';
            return isLabelValueItem(item) ? <LabelValue key={itemKey} data={item} /> : <Fragment key={itemKey}>{item}</Fragment>;
          })}
        </div>
      )
      : undefined;
  }, [node, isDevMode]);

  const nodeStyle = isConfigItemTreeNode(node) && !node.flags.isUpdated
    ? GRAY_OUT_STYLE
    : undefined;

  return isDefined(popoverContent)
    ? (
      <Popover
        disabled={isDragging}
        content={popoverContent}
        trigger="hover"
        placement="bottomLeft"
        mouseEnterDelay={0.4}
      >
        <span style={nodeStyle}>{children} <NodeIndicator node={node} /></span>
      </Popover>
    )
    : <span style={nodeStyle} title={getNodeTitle(node)}>{children} <NodeIndicator node={node} /></span>;
};
