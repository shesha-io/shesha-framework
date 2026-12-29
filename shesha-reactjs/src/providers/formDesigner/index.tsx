/* eslint @typescript-eslint/strict-boolean-expressions: "error" */
import { FC, PropsWithChildren, useCallback, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { useFormDesignerComponentGroups } from '../form/hooks';
import { FormMode, IConfigurableFormComponent, IFlatComponentsStructure, IFormSettings, isConfigurableFormComponent } from '../form/models';
import {
  FormDesignerContext,
  IFormDesignerInstance,
  IUndoable,
} from './contexts';
import { FormDesignerInstance } from './instance';
import { FormDesignerSubscriptionType, IDragPointer, IDropRefusal } from './models';
import { useFormPersister } from '../formPersisterProvider';
import { isDefined } from '@/utils/nullables';
import { useDataContextManagerActionsOrUndefined } from '../dataContextManager/hooks';
import ConditionalWrap from '@/components/conditionalWrapper';
import { DataContextProvider } from '../dataContextProvider';
import ParentProvider from '../parentProvider';
import { SheshaCommonContexts } from '../dataContextManager/models';
import { ValidationCollectorContext } from '../validator/contexts';
import { useFormBuilderFactory } from '@/form-factory/hooks';
import { useTheme } from '../theme';
import { useCanvas } from '../canvas';
import { useConfigurableActionDispatcher } from '../configurableActionsDispatcher';
import { DataContextManager, useAvailableConstantsDataNoRefresh, useConfigurationItemsLoader, useHttpClient, useSettingsComponents } from '../..';

interface IFormDesignerProviderProps {
  flatMarkup: IFlatComponentsStructure;
  formSettings: IFormSettings;
  readOnly: boolean;
}

const FormDesignerProvider: FC<PropsWithChildren<IFormDesignerProviderProps>> = ({ children, ...props }) => {
  const {
    flatMarkup,
    formSettings,
    readOnly,
  } = props;
  const toolboxComponentGroups = useFormDesignerComponentGroups();
  const formPersister = useFormPersister();
  const httpClient = useHttpClient();
  const { theme } = useTheme();
  const { activeDevice } = useCanvas();
  const noPageContext = !Boolean(useDataContextManagerActionsOrUndefined()?.getPageContext());
  const formBuilderFactory = useFormBuilderFactory();
  const { getConfigurableActionOrNull } = useConfigurableActionDispatcher();
  const settingsComponents = useSettingsComponents();
  const allData = useAvailableConstantsDataNoRefresh();
  const configurationLoader = useConfigurationItemsLoader();

  const [formDesigner] = useState<IFormDesignerInstance>(() => {
    return new FormDesignerInstance({
      httpClient,
      readOnly,
      toolboxComponentGroups,
      settingsComponents: settingsComponents,
      formPersister,
      formFlatMarkup: flatMarkup,
      formSettings,
      // logEnabled: devMode,
      formBuilderFactory,
      theme,
      activeDevice,
      getConfigurableActionOrNull: getConfigurableActionOrNull,
      appContext: allData,
      configurationLoader: configurationLoader,
    });
  });

  useEffect(() => {
    formDesigner.setReadOnly(readOnly);
  }, [formDesigner, readOnly]);
  useEffect(() => {
    formDesigner.setActiveDevice(activeDevice);
  }, [formDesigner, activeDevice]);

  // TODO: sync markup and settings
  useEffect(() => {
    formDesigner.setMarkupAndSettings(flatMarkup, formSettings);
  }, [formDesigner, flatMarkup, formSettings]);

  /* Use special format of parent properties to avoid adding form context */
  /* pageContext has added only to customize the designed form. It is not used as a data context.*/
  /* formContext has added only to customize the designed form. It is not used as a data context.*/
  return (
    <ParentProvider model={null} formMode="designer" name="designer" isScope addContext={false}>
      <ConditionalWrap
        condition={noPageContext}
        wrap={(children) => (
          <DataContextManager id="DesignerContextManager">
            <DataContextProvider
              id={SheshaCommonContexts.PageContext}
              description="Designer Page context"
              name={SheshaCommonContexts.PageContext}
              type="page"
              webStorageType="sessionStorage"
            >
              <DataContextProvider
                id={SheshaCommonContexts.FormContext}
                description="Designer Form context"
                name={SheshaCommonContexts.FormContext}
                type="form"
                webStorageType="sessionStorage"
              >
                {children}
              </DataContextProvider>
            </DataContextProvider>
          </DataContextManager>
        )}
      >
        <FormDesignerContext.Provider value={formDesigner}>
          <ValidationCollectorContext.Provider value={formDesigner.validationCollector}>
            {children}
          </ValidationCollectorContext.Provider>
        </FormDesignerContext.Provider>
      </ConditionalWrap>
    </ParentProvider>
  );
};

const useFormDesignerOrUndefined = (): IFormDesignerInstance | undefined => {
  return useContext(FormDesignerContext);
};

const useFormDesigner = (): IFormDesignerInstance => {
  const formDesigner = useFormDesignerOrUndefined();
  if (formDesigner === undefined) {
    throw new Error('useFormDesigner must be used within a FormDesignerProvider');
  }
  return formDesigner;
};

const useFormDesignerSubscription = (subscriptionType: FormDesignerSubscriptionType): object => {
  const formDesigner = useFormDesigner();

  const [dummy, forceUpdate] = useState({});
  useEffect(() => {
    return formDesigner.subscribe(subscriptionType, () => forceUpdate({}));
  }, [formDesigner, subscriptionType]);

  return dummy;
};

const getSettingsPanelServerSnapshot = (): null => null;

/**
 * Element of the properties panel to render the settings of the selected component into.
 * Note: the element is assigned by a ref callback during the commit phase, i.e. after the components are rendered.
 * `useSyncExternalStore` re-reads it right after subscribing, a plain subscription would miss that assignment
 * on mount and the components would keep rendering with the stale `null` (#4223)
 */
const useFormDesignerSettingsPanelElement = (): HTMLDivElement | null => {
  const formDesigner = useFormDesigner();

  const subscribe = useCallback(
    (onStoreChange: () => void) => formDesigner.subscribe('selection', onStoreChange),
    [formDesigner],
  );
  const getSnapshot = useCallback(() => formDesigner.settingsPanelElement, [formDesigner]);

  return useSyncExternalStore(subscribe, getSnapshot, getSettingsPanelServerSnapshot);
};

const useFormDesignerMarkup = (): IFlatComponentsStructure => {
  useFormDesignerSubscription('markup');
  return useFormDesigner().state.formFlatMarkup;
};
const useFormDesignerSettings = (): IFormSettings => {
  useFormDesignerSubscription('markup');
  return useFormDesigner().state.formSettings;
};
const useFormDesignerSettingsEditorVisible = (): boolean => {
  useFormDesignerSubscription('settings');
  return useFormDesigner().isFormSettingsVisible;
};
const useFormDesignerSelectedComponentId = (): string | undefined => {
  useFormDesignerSubscription('selection');
  return useFormDesigner().selectedComponentId;
};
const useFormDesignerSelectedComponent = (): IConfigurableFormComponent | undefined => {
  const id = useFormDesignerSelectedComponentId();
  const markup = useFormDesignerMarkup();

  return isDefined(id) && isConfigurableFormComponent(markup.allComponents[id])
    ? markup.allComponents[id]
    : undefined;
};


const useFormDesignerReadOnly = (): boolean => {
  useFormDesignerSubscription('readonly');
  return useFormDesigner().readOnly;
};
const useFormDesignerIsDebug = (): boolean => {
  useFormDesignerSubscription('debug');
  return useFormDesigner().isDebug;
};
const useFormDesignerFormMode = (): FormMode => {
  useFormDesignerSubscription('mode');
  return useFormDesigner().formMode;
};
const useFormDesignerIsModified = (): boolean => {
  useFormDesignerSubscription('data-modified');
  return useFormDesigner().isDataModified;
};

const useIsInFormDesigner = (): boolean => {
  const formDesigner = useFormDesignerOrUndefined();
  return isDefined(formDesigner);
};

/**
 * What `select` picks from the drag state of the designer. Unlike useFormDesignerSubscription, it re-renders only when the
 * picked value changes: every component on the form reads the drag state, and most of them aren't affected by a change.
 */
function useFormDesignerDragState<T>(select: (designer: IFormDesignerInstance) => T): T {
  const formDesigner = useFormDesigner();

  const subscribe = useCallback(
    (onStoreChange: () => void) => formDesigner.subscribe('drag-over', onStoreChange),
    [formDesigner],
  );
  const getSnapshot = (): T => select(formDesigner);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** Whether the item is dragged over the container (`over`), or the container refused it (`refused`). */
type ContainerDropState = 'over' | 'refused' | undefined;

const useFormDesignerContainerDropState = (containerId: string): ContainerDropState =>
  useFormDesignerDragState((designer) => !isDefined(designer.dragPointer)
    // the pointer is outside the designer
    ? undefined
    : designer.refusedDrop?.containerId === containerId
      ? 'refused'
      : designer.overContainerId === containerId ? 'over' : undefined);

/** Whether the component is the one being moved. */
const useFormDesignerIsDragged = (componentId: string | undefined): boolean =>
  useFormDesignerDragState((designer) => isDefined(componentId) && designer.draggedId === componentId);

/** The container under the pointer that refused the component being dragged, and why. */
const useFormDesignerRefusedDrop = (): IDropRefusal | undefined =>
  useFormDesignerDragState((designer) => designer.refusedDrop);

/** Type of the component being dragged, when known. */
const useFormDesignerDraggedType = (): string | undefined =>
  useFormDesignerDragState((designer) => designer.draggedType);

/** Where the pointer is while an item is dragged over the designer. */
const useFormDesignerDragPointer = (): IDragPointer | undefined => {
  useFormDesignerSubscription('drag-pointer');
  return useFormDesigner().dragPointer;
};

const useFormDesignerIsDragging = (): boolean =>
  useFormDesignerDragState((designer) => designer.isDragging);

const useFormDesignerUndoRedo = (): IUndoable => {
  useFormDesignerSubscription('history');
  const designer = useFormDesigner();
  return {
    canRedo: designer.canRedo,
    canUndo: designer.canUndo,
    redo: designer.redo,
    undo: designer.undo,
    future: designer.future,
    past: designer.past,
    history: designer.history,
    historyIndex: designer.historyIndex,
  };
};

export {
  FormDesignerProvider,
  useFormDesigner,
  useFormDesignerFormMode,
  useFormDesignerIsDebug,
  useFormDesignerIsModified,
  useFormDesignerMarkup,
  useFormDesignerOrUndefined,
  useFormDesignerReadOnly,
  useFormDesignerSelectedComponent,
  useFormDesignerSelectedComponentId,
  useFormDesignerSettings,
  useFormDesignerSettingsPanelElement,
  useFormDesignerUndoRedo,
  useFormDesignerSettingsEditorVisible,
  useFormDesignerContainerDropState,
  useFormDesignerDraggedType,
  useFormDesignerIsDragged,
  useFormDesignerRefusedDrop,
  useFormDesignerDragPointer,
  useFormDesignerIsDragging,
  useIsInFormDesigner,
};
