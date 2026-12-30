/* eslint @typescript-eslint/strict-boolean-expressions: "error" */
import ConfigurationItemsExport, { IExportInterface } from "@/components/configurationFramework/itemsExport";
import { ConfigurationItemsImport, IImportInterface } from "@/components/configurationFramework/itemsImport";
import { IAjaxResponse } from "@/interfaces";
import { FormFullName, HttpClientApi } from "@/providers";
import { IShaRouter } from "@/providers/shaRouting/contexts";
import { ConfigurationItemsExportFooter } from "@/providers/sheshaApplication/configurable-actions/configuration-items-export";
import { ConfigurationItemsImportFooter } from "@/providers/sheshaApplication/configurable-actions/configuration-items-import";
import { buildUrl } from "@/utils/url";
import { HomeOutlined, SettingOutlined } from "@ant-design/icons";
import { RefObject, ReactNode } from "react";
import * as React from "react";
import { isDefined, isNullOrWhiteSpace } from "../../utils/nullables";
import { extractErrorInfo } from "@/utils/errors";
import {
  createFolderAsync as createFolderApiAsync,
  deleteConfigurationItemAsync,
  deleteFolderAsync,
  duplicateItemAsync,
  fetchFlatTreeAsync,
  fetchItemTypesAsync,
  getRevisionJsonAsync,
  MoveNodePayload,
  moveTreeNodeAsync,
  renameFolderAsync as renameFolderApiAsync,
  restoreItemRevisionAsync,
} from "../apis";
import { confirmSaveDocumentAsync } from "../components/save-confirmation";
import {
  CIDocument,
  CloseDocumentResponse,
  ConfigItemTreeNode,
  DocumentBase,
  FolderDraft,
  FolderTreeNode,
  ForceRenderFunc, IDocumentInstance,
  isCIDocument,
  isConfigItemTreeNode,
  isNodeWithChildren,
  isSpecialTreeNode, ItemTypeDefinition,
  SaveDocumentResponse,
  SpecialTreeNode,
  StoredDocumentInfo,
  TreeNode,
  TreeNodeType,
} from "../models";
import { IAsyncStorage } from "../storage";
import { flatNode2TreeNode, getIcon } from "../tree-utils";
import { CreateFolderArgs, CreateItemArgs, CsSubscriptionType, ExportPackageArgs, ExposeArgs, GetRevisionJsonAsyncArgs, IConfigurationStudio, ImportPackageArgs, ProcessingState, RenameRevisionArgs, RestoreRevisionArgs } from "./interfaces";
import { IModalApi } from "./modalApi";
import { INotificationApi } from "./notificationApi";
import { MutableApi } from "./utils";
import { IConfigurationStudioEnvironment } from "../cs-environment/interfaces";


const SPECIAL_NODES: { HOME: SpecialTreeNode; SETTINGS: SpecialTreeNode } = {
  HOME: {
    id: 'home',
    key: 'home',
    moduleId: '',
    name: 'Home',
    label: 'Home',
    nodeType: TreeNodeType.Special,
    title: "Home",
    icon: <HomeOutlined />,
    description: '',
    itemType: 'home',
  },
  SETTINGS: {
    id: 'settings',
    key: 'settings',
    moduleId: '',
    name: 'Settings',
    label: 'Settings',
    nodeType: TreeNodeType.Special,
    title: "Settings",
    icon: <SettingOutlined />,
    description: '',
    itemType: 'settings',
  },
};

type IndexedItem<T> = {
  value: T;
  originalIndex: number;
};

type DynamicProperties<K extends string | number | symbol, T> = {
  [P in K]: T;
};

type FormIds = 'EXPOSE_EXISTING' | 'RENAME_REVISION';

const FORMS: DynamicProperties<FormIds, FormFullName> = {
  // TODO: move to metadata
  EXPOSE_EXISTING: { module: 'Shesha', name: 'cs-expose-existing' },
  RENAME_REVISION: { module: 'Shesha', name: 'cs-revision-rename' },
};

const STORAGE_KEYS = {
  OPENED_DOCS: 'openedDocs',
  ACTIVE_DOC_ID: 'activeDocId',
  TREE_EXPANDED_KEYS: 'treeExpandedKeys',
  // TREE_SELECTION: 'treeSelection',
  QUICK_SEARCH: 'quickSearch',
  ITEM_TYPE_FILTER: 'itemTypeFilter',
};

const EMPTY_PINNED_NODE_IDS: ReadonlySet<string> = new Set<string>();

interface CreateItemResponse {
  id: string;
}

export type CsSubscription = (cs: IConfigurationStudio) => void;

export type ForceUpdateTrigger = () => void;

interface ConfigurationStudioArguments {
  forceRootUpdate: ForceUpdateTrigger;
  csEnvironment: IConfigurationStudioEnvironment;
  httpClient: HttpClientApi;
  storage: IAsyncStorage;
  modalApi: IModalApi;
  notificationApi: INotificationApi;
  toolbarRef: RefObject<HTMLDivElement>;
  shaRouter: IShaRouter;
  logEnabled?: boolean;
}

export class ConfigurationStudio implements IConfigurationStudio {
  forceRootUpdate: ForceUpdateTrigger;

  csEnvironment: IConfigurationStudioEnvironment;

  private httpClient: HttpClientApi;

  private modalApi: IModalApi;

  private shaRouter: IShaRouter;

  private rootPath: string;

  private notificationApi: INotificationApi;

  private storage: IAsyncStorage;

  private subscriptions: Map<CsSubscriptionType, Set<CsSubscription>>;

  readonly renderedDocs: Map<string, ReactNode>;

  toolbarRef: RefObject<HTMLDivElement>;

  findDoc = (itemId?: string): IDocumentInstance | undefined => {
    return isDefined(itemId)
      ? this.docs.find((d) => d.itemId === itemId)
      : undefined;
  };

  setDocumentToolbarRerenderer = (itemId: string, forceRender: ForceRenderFunc): void => {
    const doc = this.findDoc(itemId);
    if (!isDefined(doc))
      return;
    doc.toolbarForceRender = forceRender;
  };

  treeLoadingState: ProcessingState;

  private _selectedNodeIds: string[] = [];

  private _isTreeDragging: boolean = false;

  private _treeNodes: TreeNode[] = [];

  private _treeNodesMap: Map<string, TreeNode> = new Map<string, TreeNode>();

  private _treeExpandedKeys: React.Key[] = [];

  private _quickSearch?: string;

  private _itemTypeFilter: string[] = [];

  private _folderDraft?: FolderDraft | undefined;

  private _pinnedNodeIds: ReadonlySet<string> = EMPTY_PINNED_NODE_IDS;

  private _itemTypes: ItemTypeDefinition[] = [];

  private _itemTypesMap: Map<string, ItemTypeDefinition> = new Map<string, ItemTypeDefinition>();

  _docs: IDocumentInstance[] = [];

  get docs(): IDocumentInstance[] {
    return this._docs;
  }

  set docs(value: IDocumentInstance[]) {
    this._docs = value;
  }

  activeDocId: string | undefined;

  private getDocumenById = (id: string): IDocumentInstance | undefined => {
    return id
      ? this.docs.find((d) => d.itemId === id)
      : undefined;
  };

  get activeDocument(): (IDocumentInstance | undefined) {
    return isDefined(this.activeDocId)
      ? this.getDocumenById(this.activeDocId)
      : undefined;
  };

  constructor(args: ConfigurationStudioArguments) {
    this.renderedDocs = new Map<string, ReactNode>();
    this.forceRootUpdate = args.forceRootUpdate;
    this.csEnvironment = args.csEnvironment;
    this.httpClient = args.httpClient;
    this.modalApi = args.modalApi;
    this.notificationApi = args.notificationApi;
    this.storage = args.storage;
    // eslint-disable-next-line no-console
    this.log = args.logEnabled === true ? console.log : () => {};
    this.treeLoadingState = { status: 'waiting' };
    this.subscriptions = new Map<CsSubscriptionType, Set<CsSubscription>>();
    this.toolbarRef = args.toolbarRef;
    this.shaRouter = args.shaRouter;
    this.rootPath = this.shaRouter.router.path;
  }

  get hasUnsavedChanges(): boolean {
    return this.docs.some((doc) => doc.isDataModified);
  };

  confirmNavigation = (newUrl: string): boolean => {
    const csRoute = this.shaRouter.router.path;
    const leaveCs = !newUrl.startsWith(csRoute);

    const confirmationRequired = this.hasUnsavedChanges && leaveCs;
    return !confirmationRequired || window.confirm("You have unsaved changes that will be lost.");
  };

  reorderDocumentsAsync = async (fromIndex: number, toIndex: number): Promise<void> => {
    const doc = this.docs[fromIndex];
    if (!isDefined(doc))
      throw new Error("Could not find document to move");

    const newDocs = [...this.docs];
    newDocs.splice(fromIndex, 1);
    newDocs.splice(toIndex, 0, doc);
    this.docs = newDocs;
    this.notifySubscribers(["tabs"]);

    await this.saveOpenedDocsAsync();
  };

  renameItemRevisionAsync = async (args: RenameRevisionArgs): Promise<boolean> => {
    const response = await this.modalApi.showModalFormAsync<IAjaxResponse<void>>({
      title: 'Name Revision',
      formId: FORMS.RENAME_REVISION,
      formArguments: {
        id: args.id,
        versionName: args.versionName,
      },
    });
    return response?.success === true;
  };

  restoreRevisionAsync = async (args: RestoreRevisionArgs): Promise<boolean> => {
    if (!(await this.modalApi.confirmYesNoAsync({ title: 'Confirm Revision Restore', content: `Are you sure you want to restore revision '${args.revisionFriendlyName}'?` })))
      return false;
    await restoreItemRevisionAsync(this.httpClient, { itemId: args.itemId, revisionId: args.revisionId });
    return true;
  };

  downloadRevisionJsonAsync = async (args: GetRevisionJsonAsyncArgs): Promise<void> => {
    await getRevisionJsonAsync(this.httpClient, { id: args.id });
  };

  get quickSearch(): string | undefined {
    return this._quickSearch;
  }

  setQuickSearch = (value: string): void => {
    this._quickSearch = value;
    this._pinnedNodeIds = EMPTY_PINNED_NODE_IDS;
    void this.saveQuickSearchAsync();
    this.notifySubscribers(['tree']);
  };

  get itemTypeFilter(): string[] {
    return this._itemTypeFilter;
  }

  setItemTypeFilter = (value: string[]): void => {
    this._itemTypeFilter = value;
    this._pinnedNodeIds = EMPTY_PINNED_NODE_IDS;
    void this.saveItemTypeFilterAsync();
    this.notifySubscribers(['tree']);
  };

  get folderDraft(): FolderDraft | undefined {
    return this._folderDraft;
  }

  /**
   * Nodes revealed after being created/renamed. The tree keeps them visible even when the active
   * search or type filter would hide them, until the search or filter changes.
   */
  get pinnedNodeIds(): ReadonlySet<string> {
    return this._pinnedNodeIds;
  }

  /**
   * Start naming a folder inline in the tree instead of opening the create/rename dialog (issue #4783).
   * The draft is rendered as a synthetic node by `filter.ts`; committing it calls the folder API.
   */
  beginFolderDraft = (draft: FolderDraft): void => {
    this._folderDraft = draft;
    // The draft row lives inside its parent container, so make sure that container is open.
    if (isDefined(draft.parentFolderId) && !this.isTreeNodeExpanded(draft.parentFolderId))
      this.expandTreeNode(draft.parentFolderId);
    else if (!isDefined(draft.parentFolderId) && !this.isTreeNodeExpanded(draft.moduleId))
      this.expandTreeNode(draft.moduleId);

    this.notifySubscribers(['tree']);
  };

  cancelFolderDraft = (): void => {
    if (!isDefined(this._folderDraft))
      return;
    this._folderDraft = undefined;
    this.notifySubscribers(['tree']);
  };

  /**
   * Commit the inline folder editor. An empty/unchanged name just cancels, matching the
   * behaviour of file explorers. The resulting folder is selected and highlighted in the tree.
   *
   * Resolves `false` when the save fails: the draft stays open with the typed name so the user can
   * correct it and retry. Resolves `true` once the draft is settled (saved or cancelled).
   */
  commitFolderDraftAsync = async (name: string): Promise<boolean> => {
    const draft = this._folderDraft;
    if (!isDefined(draft))
      return true;

    const trimmedName = name.trim();
    if (isNullOrWhiteSpace(trimmedName) || (draft.kind === 'rename' && trimmedName === draft.initialName)) {
      this.cancelFolderDraft();
      return true;
    }

    let savedFolderId: string | undefined;
    try {
      if (draft.kind === 'rename') {
        await renameFolderApiAsync(this.httpClient, { folderId: draft.folderId, name: trimmedName });
        savedFolderId = draft.folderId;
      } else {
        const response = await createFolderApiAsync(this.httpClient, {
          moduleId: draft.moduleId,
          folderId: draft.parentFolderId,
          name: trimmedName,
        });
        savedFolderId = response.result?.id;
      }
    } catch (error) {
      console.error('Failed to save folder', error);
      // Surface the server's reason (e.g. the module isn't editable); the editor keeps the typed name.
      const errorInfo = extractErrorInfo(error);
      this.notificationApi.error({
        message: `Failed to ${draft.kind} folder '${trimmedName}'`,
        description: errorInfo?.details ?? errorInfo?.message ?? undefined,
      });
      return false;
    }

    // Another draft may have been started while the request was in flight - leave that one alone.
    // No notify here: loadTreeAsync notifies once the new tree is in, so the editor row and the saved
    // folder swap in a single render. Rendering now would land mid-reload and remount the tree,
    // losing the user's scroll position.
    if (this._folderDraft === draft)
      this._folderDraft = undefined;

    await this.loadTreeAsync();
    const saved = isNullOrWhiteSpace(savedFolderId) ? undefined : this._treeNodesMap.get(savedFolderId);
    if (isDefined(saved))
      await this.revealAndSelectTreeNodeAsync(saved);
    return true;
  };

  /**
   * Expand every ancestor of a node, then select and highlight it. Used after creating any
   * node so the new item is immediately visible and selected in the tree (issue #4783).
   */
  revealAndSelectTreeNodeAsync = async (node: TreeNode): Promise<void> => {
    this.revealTreeNode(node);
    await this.doSelectTreeNodeAsync(node);
    this.notifySubscribers(['tree']);
  };

  /**
   * Expand every ancestor of a node and keep it visible through the active search/type filter,
   * without selecting it. Used before opening the node's tab, which selects it and navigates.
   */
  private revealTreeNode = (node: TreeNode): void => {
    const keysToExpand: React.Key[] = [];
    let parentId = node.parentId;
    // Guard against a malformed parent chain looping forever.
    const seen = new Set<string>();
    while (isDefined(parentId) && !seen.has(parentId)) {
      seen.add(parentId);
      if (!this.isTreeNodeExpanded(parentId))
        keysToExpand.push(parentId);
      parentId = this._treeNodesMap.get(parentId)?.parentId;
    }

    if (keysToExpand.length > 0) {
      this._treeExpandedKeys = [...this._treeExpandedKeys, ...keysToExpand];
      void this.saveTreeExpandedNodesAsync();
    }

    // Keep the node visible even if the active search or type filter doesn't match it.
    this._pinnedNodeIds = new Set([...this._pinnedNodeIds, node.id]);
  };

  get treeExpandedKeys(): React.Key[] {
    return this._treeExpandedKeys;
  };

  get treeSelectedKeys(): React.Key[] {
    return this._selectedNodeIds;
  };

  get treeSelectedNode(): TreeNode | undefined {
    const firstId = this._selectedNodeIds[0];
    return firstId !== undefined ? this._treeNodesMap.get(firstId) : undefined;
  };

  get treeSelectedNodes(): TreeNode[] {
    return this._selectedNodeIds
      .map((id) => this._treeNodesMap.get(id))
      .filter(isDefined);
  };

  get isTreeDragging(): boolean {
    return this._isTreeDragging;
  };

  setIsTreeDragging = (value: boolean): void => {
    this._isTreeDragging = value;
    this.notifySubscribers(['tree-dnd']);
  };

  get treeSelectedItemNode(): ConfigItemTreeNode | undefined {
    // Return the first selected item that is a config item
    for (const id of this._selectedNodeIds) {
      const node = this._treeNodesMap.get(id);
      if (isConfigItemTreeNode(node)) return node;
    }
    return undefined;
  };

  private saveTreeExpandedNodesAsync = async (): Promise<void> => {
    await this.storage.setAsync(STORAGE_KEYS.TREE_EXPANDED_KEYS, this._treeExpandedKeys);
  };

  private saveQuickSearchAsync = async (): Promise<void> => {
    await this.storage.setAsync(STORAGE_KEYS.QUICK_SEARCH, this._quickSearch);
  };

  private saveItemTypeFilterAsync = async (): Promise<void> => {
    await this.storage.setAsync(STORAGE_KEYS.ITEM_TYPE_FILTER, this._itemTypeFilter);
  };

  private loadTreeExpandedNodesAsync = async (): Promise<void> => {
    this._treeExpandedKeys = (await this.storage.getAsync(STORAGE_KEYS.TREE_EXPANDED_KEYS)) ?? [];
  };

  private loadQuickSearchAsync = async (): Promise<void> => {
    this._quickSearch = (await this.storage.getAsync<string>(STORAGE_KEYS.QUICK_SEARCH, false)) ?? "";
  };

  private loadItemTypeFilterAsync = async (): Promise<void> => {
    this._itemTypeFilter = (await this.storage.getAsync<string[]>(STORAGE_KEYS.ITEM_TYPE_FILTER)) ?? [];
  };

  private loadTreeStateAsync = async (): Promise<void> => {
    await this.loadQuickSearchAsync();
    await this.loadItemTypeFilterAsync();
    await this.loadTreeExpandedNodesAsync();
    // await this.loadTreeSelectionAsync();
  };

  onTreeNodeExpand = (expandedKeys: React.Key[]): void => {
    this._treeExpandedKeys = expandedKeys;
    void this.saveTreeExpandedNodesAsync();
    this.notifySubscribers(['tree']);
  };

  clearDocumentSelectionAsync = async (): Promise<void> => {
    this._selectedNodeIds = [];
    this.activeDocId = undefined;

    this.notifySubscribers(['tree', 'tabs', 'doc']);
    await Promise.resolve();
  };

  doSelectTreeNodeAsync = async (node?: TreeNode): Promise<void> => {
    this._selectedNodeIds = isDefined(node) ? [node.key.toString()] : [];
    this.notifySubscribers(['tree']);
    await Promise.resolve();
  };

  setMultiSelection = async (nodeIds: string[]): Promise<void> => {
    this._selectedNodeIds = nodeIds;
    this.notifySubscribers(['tree']);
    await Promise.resolve();
  };

  isTreeNodeExpanded = (nodeId: string): boolean => this._treeExpandedKeys.includes(nodeId);

  toggleTreeNode = (nodeId: string, expanded: boolean): void => {
    const current = this.isTreeNodeExpanded(nodeId);
    if (current === expanded)
      return;

    if (expanded)
      this._treeExpandedKeys = [...this._treeExpandedKeys, nodeId];
    else
      this._treeExpandedKeys = this._treeExpandedKeys.filter((key) => key !== nodeId);
    this.notifySubscribers(['tree']);
  };

  expandTreeNode = (nodeId: string): void => {
    this.toggleTreeNode(nodeId, true);
  };

  /**
   * @deprecated No-op. Selecting a node no longer expands/collapses it - only the chevron does (see
   * issue #4783), so the tree no longer calls this. Kept so existing callers keep compiling.
   */
  clickTreeNode = (_node: TreeNode): void => {
  };

  navigateToRoot = (): void => {
    this.shaRouter.router.push(this.rootPath);
  };

  navigateToDocumentAsync = async (docId: string): Promise<void> => {
    const currentDocId = this.getDocIdFromRoute();

    if (currentDocId === docId)
      return;

    const url = this.getDocumentUrl(docId);
    await this.shaRouter.goingToRoute(url);
  };

  openDocumentByIdAsync = async (docId: string): Promise<void> => {
    const node = this._treeNodesMap.get(docId);
    if (isDefined(node))
      await this.openDocumentByNodeAsync(node);
  };

  openDocumentByNodeAsync = async (node: TreeNode): Promise<void> => {
    if (isConfigItemTreeNode(node) && this.activeDocId !== node.id) {
      const tab = this.findDocumentById(node.id);
      if (!isDefined(tab)) {
        // load item, add new tab and select
        const newTab = await this.createNewCiTabAsync(node);
        this.notifySubscribers(['tabs']);
        // select new tab
        await this.selectTabAsync(newTab);
        this.notifySubscribers(['tabs']);
      } else {
        await this.selectTabAsync(tab);
        this.notifySubscribers(['tabs']);
      }
    } else
      if (isSpecialTreeNode(node) && this.activeDocId !== node.id) {
        const tab = this.findDocumentById(node.id);
        if (!isDefined(tab)) {
          // load item, add new tab and select
          const newTab = await this.createNewSpecialTabAsync(node);
          // select new tab
          await this.selectTabAsync(newTab);
        } else {
          await this.selectTabAsync(tab);
        }
        this.notifySubscribers(['tabs']);
      }
  };

  selectTreeNode = async (node?: TreeNode): Promise<void> => {
    await this.doSelectTreeNodeAsync(node);

    if (isDefined(node))
      await this.navigateToDocumentAsync(node.id);
  };

  //#region documents

  private loadOpenedDocsAsync = async (): Promise<void> => {
    // TODO: check type of stored value, filter/proceess documents taking into account loaded tree nodes
    const docs = (await this.storage.getAsync<StoredDocumentInfo[]>(STORAGE_KEYS.OPENED_DOCS)) ?? [];

    this.log('Convert restored docs');
    const mappedDocs = docs.map<IDocumentInstance | undefined>((d) => {
      const node = this.getTreeNodeById(d.itemId);
      if (isConfigItemTreeNode(node)) {
        const definition = this.csEnvironment.getDocumentDefinition(node.itemType);
        if (!isDefined(definition))
          return undefined;

        return definition.documentInstanceFactory({
          // cs: this,
          itemId: d.itemId,
          discriminator: node.discriminator,
          label: node.name,
          moduleId: node.moduleId,
          moduleName: node.moduleName,
          flags: node.flags,
          applicationId: node.applicationId,
          applicationName: node.applicationName,
        });
      }

      if (isSpecialTreeNode(node)) {
        const definition = this.csEnvironment.getDocumentDefinition(node.id);
        if (!isDefined(definition))
          return undefined;

        return definition.documentInstanceFactory({
          itemId: d.itemId,
          discriminator: node.itemType,
          label: node.name,
          moduleId: node.moduleId,
          moduleName: "",
          applicationId: undefined,
          applicationName: undefined,
        });
      }

      return undefined;
    })
      .filter((d) => isDefined(d));

    this.docs = mappedDocs;
  };

  private loadDocsStateAsync = async (): Promise<void> => {
    await this.loadOpenedDocsAsync();
  };

  private saveOpenedDocsAsync = async (): Promise<void> => {
    const storedData = this.docs.map<StoredDocumentInfo>((d) => ({
      itemId: d.itemId,
      label: d.label,
      type: d.type,
    }));
    await this.storage.setAsync(STORAGE_KEYS.OPENED_DOCS, storedData);
  };

  //#endregion

  //#region tabs

  private createNewCiTabAsync = async (node: ConfigItemTreeNode): Promise<CIDocument> => {
    this.log(`create CI tab for item '${node.name}'`);

    const definition = this.csEnvironment.getDocumentDefinition(node.itemType);
    if (!isDefined(definition))
      throw new Error(`Unsupported item type: '${node.itemType}'`);

    const newDocument = definition.documentInstanceFactory({
      itemId: node.id,
      discriminator: node.discriminator,
      label: node.name,
      moduleId: node.moduleId,
      moduleName: node.moduleName,
      flags: node.flags,
      applicationId: node.applicationId,
      applicationName: node.applicationName,
    });

    this.docs = [...this.docs, newDocument];
    await this.saveOpenedDocsAsync();

    this.notifySubscribers(['tabs']);

    return newDocument;
  };

  private createNewSpecialTabAsync = async (node: SpecialTreeNode): Promise<CIDocument> => {
    this.log(`create special tab for item '${node.name}'`);

    const definition = this.csEnvironment.getDocumentDefinition(node.id);
    if (!isDefined(definition))
      throw new Error(`Unknown special document: '${node.id}'`);

    const newDocument = definition.documentInstanceFactory({
      itemId: node.id,
      discriminator: node.itemType,
      label: node.name,
      moduleId: node.moduleId,
      moduleName: "",
      applicationId: undefined,
      applicationName: undefined,
    });

    this.docs = [...this.docs, newDocument];
    await this.saveOpenedDocsAsync();

    this.notifySubscribers(['tabs']);

    return newDocument;
  };

  private findDocumentById = (tabId: string): DocumentBase | undefined => {
    return this.docs.find((t) => t.itemId === tabId);
  };

  doSelectTabAsync = async (tab?: DocumentBase): Promise<void> => {
    const selectedDocId = tab?.itemId;
    this.activeDocId = selectedDocId;
    this.notifySubscribers(['tabs', 'doc']);
    await Promise.resolve();
  };

  selectTabAsync = async (tab?: DocumentBase): Promise<void> => {
    // force render old tab
    const prevDoc = this.activeDocument;

    const selectedDocId = tab?.itemId;

    await this.doSelectTabAsync(tab);
    const doc = this.findDoc(tab?.itemId);

    prevDoc?.toolbarForceRender?.();
    doc?.toolbarForceRender?.();

    // sync selection with tree when CI is selected
    if (isDefined(selectedDocId) && !this._selectedNodeIds.includes(selectedDocId)) {
      const treeNode = this.getTreeNodeById(selectedDocId);
      if (isConfigItemTreeNode(treeNode)) {
        await this.selectTreeNode(treeNode);
      }
    }
  };

  getDocumentUrl = (docId?: string): string => {
    return isNullOrWhiteSpace(docId)
      ? this.rootPath
      : buildUrl(this.rootPath, { docId: docId });
  };

  activateDocumentById = async (docId: string | undefined): Promise<void> => {
    if (this.activeDocId === docId)
      return;

    const doc = isDefined(docId) ? this.findDocumentById(docId) : undefined;
    await this.selectTabAsync(doc);
  };

  isDocOpened = (docId: string): boolean => {
    return this.docs.some((t) => t.itemId === docId);
  };

  closeDocumentAsync = async (docId: string, confirmUnsavedChanges: boolean, activateNextTab: boolean): Promise<CloseDocumentResponse> => {
    if (!this.isDocOpened(docId))
      return 'closed';

    if (confirmUnsavedChanges) {
      const doc = this.findDocumentById(docId);
      if (isDefined(doc) && isCIDocument(doc) && doc.isDataModified) {
        await this.navigateToDocumentAsync(doc.itemId);
        const result = await this.confirmSaveDocumentAsync(doc.itemId);
        if (result === 'cancel')
          return 'cancelled';
      }
    }

    const index = this.docs.findIndex((t) => t.itemId === docId);
    const isActive = this.activeDocId === docId;

    this.docs = this.docs.filter((t) => t.itemId !== docId);

    await this.saveOpenedDocsAsync();
    this.notifySubscribers(['tabs', 'doc']);

    // if the document was active - activate next if available
    if (activateNextTab || isActive) {
      const indexToSwitch = this.docs.length - 1 >= index
        ? index
        : index - 1;
      const docToSwitchTo = indexToSwitch >= 0
        ? this.docs[indexToSwitch]
        : undefined;
      if (isDefined(docToSwitchTo))
        await this.navigateToDocumentAsync(docToSwitchTo.itemId);
      else {
        this.navigateToRoot();
        await this.clearDocumentSelectionAsync();
      }
    }
    return 'closed';
  };

  closeMultipleDocumentsAsync = async (predicate: (doc: IDocumentInstance, index: number) => boolean, confirmUnsavedChanges: boolean): Promise<void> => {
    const activeDoc = this.activeDocument;
    // build list of reversed docs with active one on top of it
    const indexedDocs = this.docs.map<IndexedItem<IDocumentInstance>>((d, idx) => ({ value: d, originalIndex: idx }));
    if (isDefined(activeDoc)) {
      const activeDocIndex = indexedDocs.findIndex((d) => d.value === activeDoc);
      const [activeDocElement] = indexedDocs.splice(activeDocIndex, 1);
      if (isDefined(activeDocElement))
        indexedDocs.push(activeDocElement);
    }
    indexedDocs.reverse();

    const docsToClose = indexedDocs.filter((item) => predicate(item.value, item.originalIndex)).map((item) => item.value);

    const last = docsToClose.at(-1);
    for (const doc of docsToClose) {
      const closeResponse = await this.closeDocumentAsync(doc.itemId, confirmUnsavedChanges, doc === last);
      if (closeResponse === 'cancelled')
        return;
    }
  };

  confirmSaveDocumentAsync = async (docId: string): Promise<SaveDocumentResponse | undefined> => {
    const doc = this.findDoc(docId);
    if (isDefined(doc) && doc.isDataModified) {
      return await confirmSaveDocumentAsync(doc, this.modalApi);
    }
    return undefined;
  };

  //#endregion

  //#region subscriptions

  private getSubscriptions = (type: CsSubscriptionType): Set<CsSubscription> => {
    const existing = this.subscriptions.get(type);
    if (isDefined(existing))
      return existing;

    const subscriptions = new Set<CsSubscription>();
    this.subscriptions.set(type, subscriptions);
    return subscriptions;
  };

  subscribe(type: CsSubscriptionType, callback: CsSubscription): () => void {
    const callbacks = this.getSubscriptions(type);
    callbacks.add(callback);

    return () => this.unsubscribe(type, callback);
  }

  private unsubscribe(type: CsSubscriptionType, callback: CsSubscription): void {
    const callbacks = this.getSubscriptions(type);
    callbacks.delete(callback);
  }

  notifySubscribers(types: CsSubscriptionType[]): void {
    const allSubscriptions = new Set<CsSubscription>();
    types.forEach((type) => {
      const subscriptions = this.getSubscriptions(type);
      subscriptions.forEach((s) => allSubscriptions.add(s));
    });

    allSubscriptions.forEach((s) => (s(this)));
  }

  //#endregion

  log = (..._args: unknown[]): void => {
    // noop
  };

  get itemTypes(): ItemTypeDefinition[] {
    return this._itemTypes;
  }

  getItemTypeDefinition = (itemType: string): ItemTypeDefinition => {
    const definition = this._itemTypesMap.get(itemType);
    if (!isDefined(definition))
      throw new Error(`Item type '${itemType}' is not registered`);
    return definition;
  };

  loadItemTypesAsync = async (): Promise<void> => {
    this.log('Fetch item types');
    const backEndItemTypes = await fetchItemTypesAsync(this.httpClient);
    this.log('Fetch item types - done', backEndItemTypes);

    this._itemTypesMap.clear();
    this._itemTypes = [];

    backEndItemTypes.forEach((it) => {
      const frontEndDefinition = this.csEnvironment.getDocumentDefinition(it.itemType);
      const definition: ItemTypeDefinition = {
        itemType: it.itemType,
        discriminator: it.discriminator,
        entityClassName: it.entityClassName,
        friendlyName: it.friendlyName,
        createFormId: it.createFormId,
        renameFormId: it.renameFormId,
        // front-end specific
        icon: getIcon(
          this.csEnvironment,
          TreeNodeType.ConfigurationItem,
          it.itemType,
          false,
        ),
        editor: frontEndDefinition,
      };
      this._itemTypes.push(definition);
      this._itemTypesMap.set(it.discriminator, definition);
    });
  };

  /** @param showLoading false for a background resync: the tree keeps showing without the loading spinner. */
  loadTreeAsync = async (showLoading: boolean = true): Promise<void> => {
    if (showLoading)
      this.treeLoadingState = { status: 'loading', hint: 'Fetching data...', error: null };
    try {
      this.log('LOG: loadTreeAsync');
      const flatTreeNodes = await fetchFlatTreeAsync(this.httpClient);
      const treeNodeMap = new Map<string, TreeNode>();
      const treeNodes: TreeNode[] = [];

      // First pass: create map and shallow copies
      for await (const node of flatTreeNodes) {
        treeNodeMap.set(node.id, await flatNode2TreeNode(this.csEnvironment, node));
      };

      // Second pass: build hierarchy
      flatTreeNodes.forEach((node) => {
        const currentNode = treeNodeMap.get(node.id)!;

        if (node.moduleId && isConfigItemTreeNode(currentNode))
          currentNode.moduleName = treeNodeMap.get(node.moduleId)?.name ?? "";

        if (isDefined(node.parentId)) {
          const parent = treeNodeMap.get(node.parentId);
          if (isDefined(parent)) {
            parent.children ??= [];
            parent.children.push(currentNode);
          }
        } else {
          treeNodes.push(currentNode);
        }
      });

      this._treeNodes = treeNodes;
      this._treeNodesMap = treeNodeMap;
      this.addSpecialTreeNodes();

      this.treeLoadingState = { status: 'ready', hint: undefined, error: null };
    } catch (error) {
      this.treeLoadingState = { status: 'failed', hint: 'Failed to fetch tree', error: error };
    }

    this.notifySubscribers(['tree', 'tabs', 'doc']);
  };

  addSpecialTreeNodes = (): void => {
    this._treeNodes = [SPECIAL_NODES.HOME, ...this._treeNodes, SPECIAL_NODES.SETTINGS];
    this._treeNodesMap.set(SPECIAL_NODES.HOME.id, SPECIAL_NODES.HOME);
    this._treeNodesMap.set(SPECIAL_NODES.SETTINGS.id, SPECIAL_NODES.SETTINGS);
  };

  loadTreeAndDocsAsync = async (): Promise<void> => {
    await this.loadTreeAsync();
    await this.loadTreeStateAsync();
    await this.loadDocsStateAsync();

    this.notifySubscribers(['tree', 'tabs', 'doc']);
  };

  moveTreeNodeAsync = async (payload: MoveNodePayload): Promise<void> => {
    await moveTreeNodeAsync(this.httpClient, payload);
  };

  /**
   * Move nodes into a folder (or the module root when `folderId` is undefined). The tree is updated
   * straight away and the server is called afterwards, so the move doesn't wait for two round trips
   * (the move itself and the tree reload). On success the tree is quietly resynced with the server; on
   * failure it is reloaded to undo the local move and the error is shown.
   */
  moveTreeNodesAsync = async (payloads: MoveNodePayload[]): Promise<void> => {
    if (payloads.length === 0)
      return;

    this.moveTreeNodesLocally(payloads);
    try {
      await Promise.all(payloads.map((p) => moveTreeNodeAsync(this.httpClient, p)));
    } catch (error) {
      console.error('Failed to move nodes', error);
      const errorInfo = extractErrorInfo(error);
      this.notificationApi.error({
        message: 'Failed to move',
        description: errorInfo?.details ?? errorInfo?.message ?? undefined,
      });
      await this.loadTreeAsync();
      return;
    }
    await this.loadTreeAsync(false);
  };

  /** Server order for siblings: folders before items, then by name. */
  private compareSiblings = (a: TreeNode, b: TreeNode): number => {
    const aIsItem = isConfigItemTreeNode(a) ? 1 : 0;
    const bIsItem = isConfigItemTreeNode(b) ? 1 : 0;
    return aIsItem !== bIsItem
      ? aIsItem - bIsItem
      : a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  };

  private moveTreeNodesLocally = (payloads: MoveNodePayload[]): void => {
    let moved = false;
    for (const { nodeId, folderId } of payloads) {
      const node = this._treeNodesMap.get(nodeId);
      if (!isDefined(node))
        continue;
      const target = this._treeNodesMap.get(folderId ?? node.moduleId);
      const source = isDefined(node.parentId) ? this._treeNodesMap.get(node.parentId) : undefined;
      if (!isDefined(target) || !isNodeWithChildren(target) || target === source)
        continue;

      if (isDefined(source) && isNodeWithChildren(source))
        source.children = source.children.filter((child: TreeNode) => child.id !== nodeId);
      node.parentId = target.id;
      target.children = [...target.children, node].sort(this.compareSiblings);
      moved = true;
    }
    if (!moved)
      return;
    // A new root array so the tree (memoised on it) re-filters with the moved nodes.
    this._treeNodes = [...this._treeNodes];
    this.notifySubscribers(['tree']);
  };

  //#region crud operations

  /**
   * Folders are now named inline in the tree rather than in a dialog (issue #4783), so this
   * just opens the inline editor - the folder is created when the draft is committed.
   */
  createFolderAsync = ({ moduleId, folderId }: CreateFolderArgs): Promise<void> => {
    this.beginFolderDraft({
      kind: 'create',
      moduleId: moduleId,
      parentFolderId: folderId,
      initialName: '',
    });
    return Promise.resolve();
  };

  deleteFolderAsync = async (node: FolderTreeNode): Promise<void> => {
    // node.children may include the synthetic empty-folder placeholder (filter.ts) - exclude it.
    const hasRealChildren = node.children.some((child: TreeNode) => child.nodeType !== TreeNodeType.Placeholder);
    if (hasRealChildren) {
      await this.modalApi.warning({
        title: 'Delete Folder',
        content: (
          <div>
            The folder &quot;{node.name}&quot; cannot be deleted while it contains items.
          </div>
        ),
      });
      return;
    }
    if (!(await this.modalApi.confirmYesNoAsync({ title: 'Confirm Deletion', content: `Are you sure you want to delete '${node.name}'?` })))
      return;

    try {
      await deleteFolderAsync(this.httpClient, { folderId: node.id });
      // TODO: change selection, update tabs if required (opened items may be deleted)
      await this.loadTreeAsync();
    } catch (error) {
      console.error(`Failed to delete folder '${node.name}' (id: '${node.id}')`, error);
    }
  };

  /** Renaming reuses the same inline editor as creation (issue #4783). */
  renameFolderAsync = (node: FolderTreeNode): Promise<void> => {
    this.beginFolderDraft({
      kind: 'rename',
      moduleId: node.moduleId,
      parentFolderId: node.parentId,
      folderId: node.id,
      initialName: node.name,
    });
    return Promise.resolve();
  };

  reloadDocumentAsync = async (docId: string): Promise<void> => {
    const doc = this.getDocumenById(docId);
    if (!isDefined(doc))
      return;

    this.log('reloadItemAsync', docId);
    await doc.reloadDocumentAsync();
  };

  createItemAsync = async ({ moduleId, folderId, itemType, discriminator, prevItemId }: CreateItemArgs): Promise<void> => {
    this.log(`create item of type '${itemType}'`, { moduleId, folderId });

    const definition = this.getItemTypeDefinition(discriminator);
    if (!isDefined(definition.createFormId))
      throw new Error(`Create form is not specified for item type '${itemType}'`);

    const response = await this.modalApi.showModalFormAsync<CreateItemResponse>({
      title: `Create ${definition.friendlyName}`,
      formId: definition.createFormId,
      footerButtons: definition.editor?.createModalFooterButtons ?? 'default',
      formArguments: {
        moduleId: moduleId,
        folderId: folderId,
        prevItemId: prevItemId,
        itemType: itemType,
        discriminator: discriminator,
      },
    });
    await this.loadTreeAsync();

    if (!isNullOrWhiteSpace(response?.id)) {
      const treeNode = this._treeNodesMap.get(response.id);

      if (isDefined(treeNode) && isConfigItemTreeNode(treeNode)) {
        // Reveal the new node in the tree (issue #4783). Selecting the tab below selects the node and
        // navigates to it - preselecting here would make selectTabAsync skip that navigation.
        this.revealTreeNode(treeNode);

        // load item, add new tab and select
        const newTab = await this.createNewCiTabAsync(treeNode);

        // select new tab
        await this.selectTabAsync(newTab);
        this.notifySubscribers(['tabs']);
      } else
        console.error(`Tree node not found for a new item with id = '${response.id}'. Item type = '${itemType}'`);
    } else
      console.error(`Item creation API didn't return expected id of a new item. Item type = '${itemType}'`);
  };

  deleteItemAsync = async (node: ConfigItemTreeNode): Promise<void> => {
    const definition = this.getItemTypeDefinition(node.discriminator);
    if (!(await this.modalApi.confirmYesNoAsync({ title: 'Confirm Deletion', content: `Are you sure you want to delete ${definition.friendlyName} '${node.name}'?` })))
      return;

    const docId = node.id;
    try {
      await deleteConfigurationItemAsync(this.httpClient, { itemId: docId });

      if (this.isDocOpened(docId))
        await this.closeDocumentAsync(docId, false, true);

      await this.loadTreeAsync();
    } catch (error) {
      console.error(`Failed to delete ${definition.friendlyName} '${node.name}' (id: '${docId}')`, error);
    }
  };

  renameItemAsync = async (node: ConfigItemTreeNode): Promise<void> => {
    try {
      const definition = this.getItemTypeDefinition(node.discriminator);
      if (!isDefined(definition.renameFormId))
        throw new Error("Rename form is not configured for item type '" + node.itemType + "'");

      await this.modalApi.showModalFormAsync({
        title: `Rename ${definition.friendlyName}`,
        formId: definition.renameFormId,
        formArguments: {
          itemId: node.id,
          name: node.name,
        },
      });

      await this.loadTreeAndDocsAsync();
    } catch (error) {
      console.error(`Failed to rename folder '${node.name}' (id: '${node.id}')`, error);
    }
  };

  duplicateItemAsync = async (node: ConfigItemTreeNode): Promise<void> => {
    const definition = this.getItemTypeDefinition(node.discriminator);
    try {
      const response = await duplicateItemAsync(this.httpClient, { itemId: node.id });
      if (!response.success)
        return;

      await this.loadTreeAsync();
      const duplicateId = response.result?.itemId;

      if (!isNullOrWhiteSpace(duplicateId)) {
        const treeNode = this._treeNodesMap.get(duplicateId);

        if (isDefined(treeNode) && isConfigItemTreeNode(treeNode)) {
          // Reveal the duplicate in the tree (issue #4783); selecting its tab below selects and navigates.
          this.revealTreeNode(treeNode);

          // load item, add new tab and select
          const newTab = await this.createNewCiTabAsync(treeNode);

          // select new tab
          await this.selectTabAsync(newTab);
          this.notifySubscribers(['tabs']);
        } else
          console.error(`Tree node not found for a new item with id = '${duplicateId}'. Item type = '${node.itemType}'`);
      } else
        console.error(`Item creation API didn't return expected id of a new item. Item type = '${node.itemType}'`);
    } catch (error) {
      this.showError(`Failed to duplicate ${definition.friendlyName} '${node.name}'`, error);
    }
  };

  setDocumentModified = (docId: string, isModified: boolean): void => {
    const doc = this.getDocumenById(docId);
    if (isDefined(doc) && doc.isDataModified !== isModified) {
      doc.isDataModified = isModified;
      this.notifySubscribers(['doc', 'tabs']);
    }
  };

  showRevisionHistoryAsync = (node: ConfigItemTreeNode): Promise<void> => {
    const doc = this.getDocumenById(node.id);
    if (!isDefined(doc))
      return Promise.reject(`Document with id = '${node.id}' not found`);

    doc.isHistoryVisible = true;
    this.notifySubscribers(['doc']);

    return Promise.resolve();
  };

  hideRevisionHistoryAsync = (docId: string): Promise<void> => {
    const doc = this.getDocumenById(docId);
    if (!isDefined(doc))
      return Promise.reject(`Document with id = '${docId}' not found`);

    doc.isHistoryVisible = false;
    this.notifySubscribers(['doc']);

    return Promise.resolve();
  };

  exposeExistingAsync = async ({ moduleId, folderId }: ExposeArgs): Promise<void> => {
    await this.modalApi.showModalFormAsync({
      title: 'Expose Configuration',
      formId: FORMS.EXPOSE_EXISTING,
      formArguments: {
        moduleId: moduleId,
        folderId: folderId,
      },
    });
    await this.loadTreeAsync();
  };

  importPackageAsync = async (_args: ImportPackageArgs): Promise<void> => {
    const importerApi = new MutableApi<IImportInterface>();

    const responseData = await this.modalApi.showModalContentAsync<{ response: boolean }>(({ resolve, removeModal }) => {
      const hideModal = (): void => {
        resolve({ response: false });
        removeModal();
      };

      const onImported = (): void => {
        removeModal();
        resolve({ response: true });
      };
      return {
        title: 'Import Configuration',
        content: <ConfigurationItemsImport onImported={onImported} setImporterApi={(api) => importerApi.setApi(api)} />,
        footer: <ConfigurationItemsImportFooter hideModal={hideModal} importerApi={importerApi} onImported={onImported} />,
      };
    });

    if (responseData?.response === true)
      await this.loadTreeAsync();
  };

  exportPackageAsync = async (_args: ExportPackageArgs): Promise<void> => {
    const exporterApi = new MutableApi<IExportInterface>();

    const responseData = await this.modalApi.showModalContentAsync<{ response: boolean }>(({ resolve, removeModal }) => {
      const hideModal = (): void => {
        resolve({ response: false });
        removeModal();
      };

      const onExported = (): void => {
        removeModal();
        resolve({ response: true });
      };
      return {
        title: 'Export Configuration',
        content: (
          <ConfigurationItemsExport
            setExporterApi={(api) => exporterApi.setApi(api)}
            onExported={onExported}
          />
        ),
        footer: (<ConfigurationItemsExportFooter hideModal={hideModal} exporterApi={exporterApi} />),
      };
    });

    if (responseData?.response === true)
      await this.loadTreeAsync();
  };

  //#endregion

  showError = (errorMessage: string, _error?: unknown): void => {
    this.notificationApi.error({ message: errorMessage });
  };

  getTreeNodeById = (itemId: string): TreeNode | undefined => {
    return this._treeNodesMap.get(itemId);
  };

  get selectedNodeId(): string | undefined {
    return this._selectedNodeIds[0];
  };

  get treeNodes(): TreeNode[] {
    return this._treeNodes;
  }

  getDocIdFromRoute = (): string | undefined => {
    const { docId } = this.shaRouter.router.query;
    return isDefined(docId) && typeof (docId) === 'string' && !isNullOrWhiteSpace(docId)
      ? docId
      : undefined;
  };

  navigateAfterInitAsync = async (): Promise<void> => {
    // get id of the document from the router and open tab
    const docId = this.getDocIdFromRoute();
    if (!isNullOrWhiteSpace(docId)) {
      // open document
      await this.openDocumentByIdAsync(docId);
    } else {
      // if docId is not provided - check opened tabs and select first one
      const doc = this.docs.at(0);
      if (isDefined(doc)) {
        await this.navigateToDocumentAsync(doc.itemId);
      } else {
        // open home page
        // await this.openDocById('home');
      }
    }
  };

  init = async (): Promise<void> => {
    this.log('CS: initialization');

    await this.loadItemTypesAsync();
    await this.loadTreeAndDocsAsync();
    await this.navigateAfterInitAsync();

    this.log('CS: initialization - done');
  };
}
