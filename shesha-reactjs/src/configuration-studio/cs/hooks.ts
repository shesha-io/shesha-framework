import { ReactNode, useEffect, useState } from "react";
import { CloseDocumentResponse, ConfigItemTreeNode, FolderDraft, IDocumentInstance, ItemTypeDefinition, TreeNode } from "../models";
import { CsSubscriptionType, ProcessingState } from "./interfaces";
import { useConfigurationStudio, useConfigurationStudioIfAvailable } from "./contexts";
import { TreeProps } from "antd";
import { isDefined } from "../../utils/nullables";


type ExpandedKeys = TreeProps['expandedKeys'];
type SeletcedKeys = TreeProps['selectedKeys'];
type OnTreeExpand = Required<TreeProps<TreeNode>>['onExpand'];

export const useCsSubscription = (subscriptionType: CsSubscriptionType): object => {
  const cs = useConfigurationStudioIfAvailable();

  const [dummy, forceUpdate] = useState({});
  useEffect(() => {
    if (isDefined(cs)) {
      // Subscribe to changes
      const unsubscribe = cs.subscribe(subscriptionType, () => forceUpdate({}));
      return unsubscribe; // Cleanup on unmount
    } else
      return undefined;
  }, [cs, subscriptionType]);

  return dummy;
};

export type UseCsTreeResponse = {
  readonly treeNodes: TreeNode[];
  readonly getTreeNodeById: (itemId: string) => TreeNode | undefined;
  readonly treeLoadingState: ProcessingState;
  loadTreeAsync: () => Promise<void>;

  quickSearch?: string | undefined;
  setQuickSearch: (value: string) => void;
  itemTypeFilter: string[];
  setItemTypeFilter: (value: string[]) => void;
  itemTypes: ItemTypeDefinition[];
  expandedKeys: ExpandedKeys;
  selectedKeys: SeletcedKeys;
  selectedNodes: TreeNode[];
  selectedItemNode?: ConfigItemTreeNode | undefined;
  onNodeExpand: OnTreeExpand;
  /** Folder currently being named inline in the tree (issue #4783). */
  folderDraft: FolderDraft | undefined;
  /** Nodes kept visible through the active search/type filter (just created or renamed). */
  pinnedNodeIds: ReadonlySet<string>;
};
export const useCsTree = (): UseCsTreeResponse => {
  const cs = useConfigurationStudio();
  useCsSubscription('tree');

  return {
    treeNodes: cs.treeNodes,
    getTreeNodeById: cs.getTreeNodeById,
    loadTreeAsync: cs.loadTreeAndDocsAsync,
    treeLoadingState: cs.treeLoadingState,
    quickSearch: cs.quickSearch,
    setQuickSearch: cs.setQuickSearch,
    itemTypeFilter: cs.itemTypeFilter,
    setItemTypeFilter: cs.setItemTypeFilter,
    itemTypes: cs.itemTypes,
    expandedKeys: cs.treeExpandedKeys,
    selectedKeys: cs.treeSelectedKeys,
    selectedNodes: cs.treeSelectedNodes,
    selectedItemNode: cs.treeSelectedItemNode,
    onNodeExpand: cs.onTreeNodeExpand,
    folderDraft: cs.folderDraft,
    pinnedNodeIds: cs.pinnedNodeIds,
  };
};

export type UseCsTreeDndResponse = {
  readonly isDragging: boolean;
  setIsDragging: (isDragging: boolean) => void;
};

const EMPTY_CS_TREE_DND_RESPONSE: UseCsTreeDndResponse = {
  isDragging: false,
  setIsDragging: () => {
    //
  },
};

export const useCsTreeDnd = (): UseCsTreeDndResponse => {
  const cs = useConfigurationStudioIfAvailable();
  useCsSubscription('tree-dnd');
  return isDefined(cs)
    ? {
      isDragging: cs.isTreeDragging,
      setIsDragging: cs.setIsTreeDragging,
    }
    : EMPTY_CS_TREE_DND_RESPONSE;
};

export type UseCsTabsResponse = {
  readonly docs: IDocumentInstance[];
  readonly renderedDocs: Map<string, ReactNode>;
  readonly activeDocId: string | undefined;
  readonly activeDocument: IDocumentInstance | undefined;
  readonly navigateToDocumentAsync: (docId: string) => Promise<void>;
  readonly closeDocumentAsync: (tabId: string, confirmUnsavedChanges: boolean, activateNextTab: boolean) => Promise<CloseDocumentResponse>;
  readonly reloadDocumentAsync: (tabId: string) => Promise<void>;
  readonly closeMultipleDocumentsAsync: (predicate: (doc: IDocumentInstance, index: number) => boolean, confirmUnsavedChanges: boolean) => Promise<void>;
  readonly reorderDocumentsAsync: (fromIndex: number, toIndex: number) => Promise<void>;
};
export const useCsTabs = (): UseCsTabsResponse => {
  const cs = useConfigurationStudio();
  useCsSubscription('tabs');

  return {
    docs: cs.docs,
    activeDocId: cs.activeDocId,
    activeDocument: cs.activeDocument,
    navigateToDocumentAsync: cs.navigateToDocumentAsync,
    closeDocumentAsync: cs.closeDocumentAsync,
    reloadDocumentAsync: cs.reloadDocumentAsync,
    closeMultipleDocumentsAsync: cs.closeMultipleDocumentsAsync,
    reorderDocumentsAsync: cs.reorderDocumentsAsync,
    renderedDocs: cs.renderedDocs,
  };
};

export type UseActiveDocResponse = IDocumentInstance | undefined;

export const useActiveDoc = (): UseActiveDocResponse => {
  const cs = useConfigurationStudio();
  useCsSubscription('doc');

  return cs.activeDocument;
};


