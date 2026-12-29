import {
  FieldValidationError,
  IAsyncValidationError,
  IComponentSettingsFormFactory, ISettingsFormFactory,
} from '@/interfaces';
import { IPropertyMetadata } from '@/interfaces/metadata';
import {
  FormMarkup,
  FormMode,
  IConfigurableFormComponent,
  IFlatComponentsStructure,
  IFormSettings,
} from '../form/models';
import { createNamedContext } from '@/utils/react';
import { BaseHistoryItem, FormDesignerSubscription, FormDesignerSubscriptionType, IDragPointer, IDropRefusal } from './models';
import { IValidationCollector } from '../validator/interfaces';
import { ReactNode } from 'react';
import { DeviceTypes } from '../canvas/contexts';

interface AddComponentPayloadBase {
  index: number;
  containerId: string;
}

export interface IComponentAddPayload extends AddComponentPayloadBase {
  componentType: string;
}

export interface IAddDataPropertyPayload {
  propertyMetadata: IPropertyMetadata;
  index: number;
  containerId: string;
}

export interface IUpdateChildComponentsPayload {
  containerId: string;
  componentIds: string[];
}

export interface IComponentDeletePayload {
  componentId: string;
}

export interface IComponentDuplicatePayload {
  componentId: string;
}

export interface IComponentUpdatePayload<TModel extends IConfigurableFormComponent = IConfigurableFormComponent> {
  componentId: string;
  updater: (model: TModel) => TModel;
}

export const VALIDATABLE_ITEM_TYPES = {
  COMPONENT: "component",
  FORM_SETTINGS: "form-settings",
} as const;

export type IValidationResultsPayload = ({ type: typeof VALIDATABLE_ITEM_TYPES.COMPONENT; componentId: string } | { type: typeof VALIDATABLE_ITEM_TYPES.FORM_SETTINGS }) & {
  displayName: string | ReactNode;
  validationErrors: IAsyncValidationError[];
};

export type IUndoable = {
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  past: BaseHistoryItem[];
  future: BaseHistoryItem[];
  history: BaseHistoryItem[];
  historyIndex: number;
};

export type FormDesignerFormState = {
  formSettings: IFormSettings;
  formFlatMarkup: IFlatComponentsStructure;
};

type FormDesignerState = {
  state: FormDesignerFormState;

  selectedComponentId: string | undefined;
  isDragging: boolean;
  hasDragged: boolean;
  /** The container the dragged item is over, when there is one. */
  overContainerId: string | undefined;
  refusedDrop: IDropRefusal | undefined;
  /** Type of the component being dragged, when known. */
  draggedType: string | undefined;
  /** Id of the component being moved, when it is one on the form. */
  draggedId: string | undefined;
  /** Where the pointer is while an item is dragged over the designer; undefined while it is outside. */
  dragPointer: IDragPointer | undefined;

  isDataModified: boolean;

  isDebug: boolean;
  readOnly: boolean;
  formMode: FormMode;

  settingsPanelElement: HTMLDivElement | null;
  validationCollector: IValidationCollector;
  formSettingsFormMarkup: FormMarkup;

  isFormSettingsVisible: boolean;
};

type FormDesignerActions = {
  setMarkupAndSettings: (flatMarkup: IFlatComponentsStructure, settings: IFormSettings) => void;

  addComponent: (payload: IComponentAddPayload) => void;
  updateComponent: <TModel extends IConfigurableFormComponent = IConfigurableFormComponent>(payload: IComponentUpdatePayload<TModel>) => Promise<void>;
  deleteComponent: (payload: IComponentDeletePayload) => void;
  deleteSelectedComponent: () => boolean;
  duplicateComponent: (payload: IComponentDuplicatePayload) => void;
  updateChildComponents: (payload: IUpdateChildComponentsPayload) => void;
  addDataProperty: (payload: IAddDataPropertyPayload) => void;

  /** `componentType`: the type of the component the dragged toolbox item adds. */
  startDraggingNewItem: (componentType?: string) => void;
  endDraggingNewItem: () => void;
  /** `componentId`: the component dragged out of the container. */
  startDragging: (containerId: string, componentId?: string) => void;
  dragOver: (containerId: string | undefined) => void;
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
  setActiveDevice: (value: DeviceTypes | undefined) => void;
  setFormMode: (value: FormMode) => void;

  getCachedComponentEditor: <TModel extends IConfigurableFormComponent = IConfigurableFormComponent>(type: string, evaluator: () => ISettingsFormFactory<TModel> | undefined) => (IComponentSettingsFormFactory<TModel> | undefined);

  /** Returns a function that cancels the subscription */
  subscribe: (type: FormDesignerSubscriptionType, callback: FormDesignerSubscription) => () => void;
  loadAsync: () => Promise<void>;
  saveAsync: () => Promise<void>;

  setSettingsPanelElement: (element: HTMLDivElement | null) => void;
  validateFormAsync: () => Promise<void>;
  validateFormAndSaveResultsAsync: () => Promise<void>;
  getValidationResults: () => FieldValidationError[];
  openFormSettings: () => void;
  closeFormSettings: () => void;
};

export type IFormDesignerInstance = FormDesignerActions & IUndoable & FormDesignerState;

export const FormDesignerContext = createNamedContext<IFormDesignerInstance | undefined>(undefined, "FormDesignerContext");
