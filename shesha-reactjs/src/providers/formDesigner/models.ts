import {
  IFormValidationErrors,
  ISettingsFormFactory,
} from '@/interfaces';
import { IPropertyMetadata } from '@/interfaces/metadata';
import { FormMode, IFlatComponentsStructure, IFormSettings } from "../form/models";
import { IComponentUpdatePayload } from './contexts';

/** Named Data Source */
export interface IDataSource {
  id: string;
  name: string;
  module: string | null;
  containerType: string;
  items: IPropertyMetadata[];
}

/** A container that refused the component being dragged, see `IToolboxComponent.requiredParent`. */
export interface IDropRefusal {
  containerId: string;
  /** Why the component can't go into the container. */
  message: string;
}

/** Where the pointer is in the viewport (`clientX`, `clientY`). */
export interface IDragPointer {
  x: number;
  y: number;
}

export type IComponentSettingsEditorsCache = Record<string, ISettingsFormFactory>;

export type FormDesignerSubscription = (designer: IFormDesignerInstance) => void;
export type FormDesignerSubscriptionType = 'markup' | 'selection' | 'readonly' | 'mode' | 'debug' | 'history' | 'data-modified' | 'settings-tab' | 'settings' | 'dragOver' | 'drag-pointer';

interface AddComponentPayloadBase {
  index: number;
  containerId: string;
}

interface IComponentAddPayload extends AddComponentPayloadBase {
  componentType: string;
}

interface IAddDataPropertyPayload {
  propertyMetadata: IPropertyMetadata;
  index: number;
  containerId: string;
}

interface IUpdateChildComponentsPayload {
  containerId: string;
  componentIds: string[];
}

interface IComponentDeletePayload {
  componentId: string;
}

interface IComponentDuplicatePayload {
  componentId: string;
}

type Undoable = {
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
};

type FormDesignerFormState = {
  formSettings: IFormSettings;
  formFlatMarkup: IFlatComponentsStructure;
  validationErrors?: IFormValidationErrors | undefined;
};

type FormDesignerState = {
  // toolboxComponentGroups: IToolboxComponentGroup[];
  state: FormDesignerFormState;

  selectedComponentId: string | undefined;
  isDragging: boolean;
  hasDragged: boolean;
  overContainerId: string;
  refusedDrop: IDropRefusal | undefined;
  /** Type of the component being dragged, when known. */
  draggedType: string | undefined;
  /** Where the pointer is while an item is dragged over the designer. */
  dragPointer: IDragPointer | undefined;

  isDebug: boolean;
  readOnly: boolean;
  formMode: FormMode;

  settingsPanelElement: HTMLDivElement | null;
};

type FormDesignerActions = {
  setMarkupAndSettings: (flatMarkup: IFlatComponentsStructure, settings: IFormSettings) => void;

  addComponent: (payload: IComponentAddPayload) => void;
  updateComponent: (payload: IComponentUpdatePayload) => void;
  deleteComponent: (payload: IComponentDeletePayload) => void;
  duplicateComponent: (payload: IComponentDuplicatePayload) => void;
  updateChildComponents: (payload: IUpdateChildComponentsPayload) => void;
  addDataProperty: (payload: IAddDataPropertyPayload) => void;

  /** `componentType`: the type of the component the dragged toolbox item adds. */
  startDraggingNewItem: (componentType?: string) => void;
  endDraggingNewItem: () => void;
  /** `componentId`: the component dragged out of the container. */
  startDragging: (containerId: string, componentId?: string) => void;
  dragOver: (containerId: string) => void;
  endDragging: () => void;
  /**
   * Called on every dragover in the designer, before SortableJS asks the containers under the pointer to take the item.
   * `pointer`: where the pointer is, for the drag chip.
   */
  startDragOver: (pointer?: IDragPointer) => void;
  /** Called when the item is dragged out of the designer, so the drag chip and the container frames hide. */
  leaveDesigner: () => void;
  /**
   * Whether the component being dragged may be dropped into the container, see `IToolboxComponent.requiredParent`. Asked by
   * SortableJS, the container under the pointer first; when it refuses, it is shown with the reason.
   * `markupContainerId`: the id of the container in the form markup, when it differs (in a subform).
   */
  askToDropInto: (containerId: string, markupContainerId?: string) => boolean;

  setSelectedComponent: (id: string) => void;

  setDebugMode: (isDebug: boolean) => void;

  updateFormSettings: (settings: IFormSettings) => void;

  setReadOnly: (value: boolean) => void;
  setFormMode: (value: FormMode) => void;

  getCachedComponentEditor: (type: string, evaluator: () => ISettingsFormFactory) => ISettingsFormFactory | undefined;

  /** Returns a function that cancels the subscription */
  subscribe: (type: FormDesignerSubscriptionType, callback: FormDesignerSubscription) => () => void;

  setSettingsPanelElement: (element: HTMLDivElement | null) => void;
};

type IFormDesignerInstance = FormDesignerActions & Undoable & FormDesignerState;

export type BaseHistoryItem = {
  description: string;
  time: Date;
};

type IssueSeverity = 'warning' | 'error';
export type ConfigurationIssue = {
  severity: IssueSeverity;
  location: string;
  property: string;
  message: string;
  code?: string | undefined;
};
