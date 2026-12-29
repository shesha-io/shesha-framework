/* eslint @typescript-eslint/strict-boolean-expressions: "error" */
import { isPropertySettings, updateJsSettingsForComponents } from '@/designer-components/_settings/utils/utils';
import { normalizeSingleBraceAccessor } from '@/providers/form/utils/mustacheNormalization';
import {
  isConfigurableItemFullName,
  isValidConfigurableItemFullName,
  isValidConfigurableItemIdentifier,
  isValidConfigurableItemRawId,
  IToolboxComponent,
  IToolboxComponentGroup,
  IToolboxComponents, SettingsMigrationContext,
  ValidationNodeRef,
} from '@/interfaces';
import { IPropertyMetadata } from '@/interfaces/metadata';
import {
  getEmptyFlatMarkup,
  HttpClientApi,
  IApplicationApi,
  isComponentsContainer,
  isConfigurableFormComponent,
  isObjectWithStringId,
  RootContexts,
  STYLE_BOX_CSS_POPERTIES,
  StyleBoxValue,
  useBlockingLoader,
  useDataTableStateOrUndefined,
  useGlobalState,
  useHttpClient,
  useMetadataDispatcher,
} from '@/providers';
import {
  useDataContextManagerActionsOrUndefined,
  useDataContextManagerOrUndefined,
} from '@/providers/dataContextManager/hooks';
import { IDataContextFull, useDataContextOrUndefined } from '@/providers/dataContextProvider/contexts';
import { ISelectionProps } from '@/providers/dataTable/interfaces';
import { executeFunction } from '@/utils';
import { Migrator } from '@/utils/fluentMigrator/migrator';
import { ExpressionNodeValue } from '@/utils/jsonLogic';
import { getFullPath } from '@/utils/metadata/helpers';
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';
import { isPromise } from '@/utils/promises';
import { deepCopyViaJson, deepMergeSkipUndefinedFunc, deepMergeValues, getStringPropertyOrUndefined, jsonSafeParse, unproxyValue, unsafeGetValueByPropertyName } from '@/utils/object';
import { QueryStringParams } from '@/utils/url';
import { nanoid } from '@/utils/uuid';
import { App } from 'antd';
import { MessageInstance } from 'antd/es/message/interface';
import camelcase from 'camelcase';
import FileSaver from 'file-saver';
import moment from 'moment';
import Mustache from 'mustache';
import { CSSProperties, ReactNode, useRef } from 'react';
import { IArgumentsEvaluationContext } from '../configurableActionsDispatcher/contexts';
import { IDataContextManagerActions, IDataContextManagerFullInstance, IDataContextsData, SheshaCommonContexts } from '../dataContextManager/models';
import { ISetStatePayload } from '../globalState/contexts';
import { IParentProviderProps, useParentOrUndefined } from '../parentProvider/index';
import { IAnyObject } from './../../interfaces/anyObject';
import { IFormApi } from './formApi';
import {
  ActionParametersDictionary,
  DEFAULT_FORM_SETTINGS,
  EditMode,
  FormFullName,
  FormIdentifier,
  FormMarkup,
  FormMarkupFactory,
  FormMarkupFactoryArgs,
  FormMarkupWithSettings,
  FormRawMarkup,
  FormUid,
  IComponentsContainer,
  IConfigurableFormComponent,
  IFlatComponentsStructure,
  IFormDto,
  IFormSettings,
  IFormValidationRulesOptions,
  IPersistedFormProps,
  IPropertySetting,
  MESSAGES,
  ROOT_COMPONENT_KEY,
} from './models';
import { isHasPropsAccessor, makeObservableProxy, ProxyPropertiesAccessors, TypedProxy } from './observableProxy';
import { useShaFormDataUpdate, useShaFormInstanceOrUndefined } from './providers/shaFormProvider';
import { IShaFormInstance } from './store/interfaces';
import { isHasDataGetter } from './touchableProperty';
import { getActualModel, updateActualPropertyValue } from './utils/js-settings';
import { findToolboxComponent, getToolboxComponent } from './utils/markup';
import {
  executeExpression,
  executeScript,
  executeScriptSync,
  FunctionExecutor,
  getFunctionExecutor,
  IExpressionExecuterArguments,
  IExpressionExecuterFailedHandler,
} from './utils/scripts';
import { IMetadataDispatcher } from '../metadataDispatcher/contexts';
import { IModalApi } from '../dynamicModal/modalApi';
import { useModalApiWithFallback } from '../dynamicModal';
import { firstNonEmptyString } from '@/utils/string';
import { getComponentDefinitions } from './defaults/toolboxComponents';
import RawAsyncValidator, { InternalRuleItem, RuleItem, Rules, ValidateError, Values } from '@rc-component/async-validator';
import { isNonEmptyArray } from '@/utils/array';
import { useComponentApiUpdate } from '../componentApi/provider';
import { IUtilsApi } from '@/publicJsApis/apis/utils';
import { IActionsApi } from '@/publicJsApis/apis/actions';
import { ICurrentUserApi } from '@/publicJsApis/apis/user';
import { isEqual } from 'lodash';
import { getComponentComplexValidationRules, getComponentValidationRules } from '../formValidator/utils';
import { ContextConfigurableActionGetter, IGetContextualConfigurableActionPayload } from '../configurableActionsDispatcher/models';
import { FormDesignerComponentGetter } from './hooks';
import { IConfigurableActionDescriptor } from '@/interfaces/configurableAction';
import { RuleObject } from 'antd/es/form';
import { IBlockingLoader, ILoaderInstance } from '../blockingLoader/instance';
import { formCleanups } from './migration/formCleanups';

export {
  executeExpression, executeScript,
  // scripts
  executeScriptSync,
  // prop settings
  getActualModel,
  updateActualPropertyValue as getActualPropertyValue, getFunctionExecutor, type FunctionExecutor,
  type IExpressionExecuterArguments,
  type IExpressionExecuterFailedHandler,
};

type MomentType = typeof moment;

export interface IPageApi {
  readonly state: IDataContextFull | undefined;
  location: Location | undefined;
  /**
   * Show blocking loader overlay scoped to this form
   * @param message Optional message to display
   * @param isBlocking Optional blocking mode
   * @returns Loader instance with methods for progressive feedback
   */
  showLoader: (message?: string, isBlocking?: boolean) => ILoaderInstance;
  /**
   * Hide all active loaders
   */
  hideLoaders: () => void;
}

/** Interface to get all avalilable data */
export interface IApplicationContext<Value extends object = object> {
  readonly utils: IUtilsApi;
  readonly actions: IActionsApi;
  readonly user: ICurrentUserApi;

  contextManager?: IDataContextManagerFullInstance;
  metadataDispatcher?: IMetadataDispatcher;

  /** Application Api */
  readonly application?: IApplicationApi;
  /** Page Api */
  readonly page?: IPageApi;
  /** Form Api */
  readonly form?: IFormApi<Value> | undefined;

  readonly storage?: IDataContextFull;

  /** Form data */
  data?: Value | undefined;

  /** Contexts datas */
  contexts: IDataContextsData | undefined;
  /** Global state
   * @deprecated
   */
  globalState: IAnyObject | undefined;
  /** Table selection */
  selectedRow: ISelectionProps | undefined;
  /** Moment function */
  moment: MomentType;
  /** Http Client */
  http: HttpClientApi;
  /** Message API */
  message: MessageInstance;
  /** Modal API - for displaying dialogs and forms in modals (limited functionality if DynamicModalProvider is not available) */
  modal: IModalApi;
  /** File Saver API */
  fileSaver: (data: Blob | string, filename?: string) => void;

  /** Last updated date */
  lastUpdated?: Date;

  /** @deprecated use page.context instead */
  pageContext?: IDataContextFull;

  setGlobalState: (payload: ISetStatePayload) => void;
  /**
   * Query string values. Is used for backward compatibility only
   */
  query: QueryStringParams;
  /**
   * Initial form values. Is used for backward compatibility only
   */
  initialValues?: object | undefined;
  /**
   * Parent form values. Is used for backward compatibility only
   */
  parentFormValues?: object | undefined;

  /**
   * Function for testing
   */
  test?: { getArguments: (args: Array<object> | object) => unknown[] };
}

export const isApplicationContext = (obj: object): obj is IApplicationContext => Boolean(obj) && 'data' in obj && 'contexts' in obj && 'application' in obj && 'form' in obj;

export type GetAvailableConstantsDataArgs<TValues extends object = object> = {
  topContextId?: string;
  shaForm?: IShaFormInstance<TValues>;
  queryStringGetter?: () => QueryStringParams;
};

export type AvailableConstantsContext = {
  closestShaFormApi: IFormApi | undefined;
  selectedRow?: ISelectionProps | undefined;
  dcm: IDataContextManagerActions | undefined;
  metadataDispatcher: IMetadataDispatcher | undefined;
  closestContextId: string | undefined;
  globalState: IAnyObject | undefined;
  setGlobalState: (payload: ISetStatePayload) => void;
  message: MessageInstance;
  modal: IModalApi;
  httpClient: HttpClientApi;
  pageLoader: IBlockingLoader;
};


export const toBase64 = (file: Blob): Promise<string> => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.readAsDataURL(file);
  reader.onload = () => resolve(reader.result as string);
  reader.onerror = reject;
});

const useBaseAvailableConstantsContexts = (): AvailableConstantsContext => {
  const { message } = App.useApp();
  const modal = useModalApiWithFallback();
  const { globalState, setState: setGlobalState } = useGlobalState();
  // get closest data context Id
  const closestContextId = useDataContextOrUndefined()?.id;
  // get selected row if exists
  const selectedRow = useDataTableStateOrUndefined()?.selectedRow;
  const httpClient = useHttpClient();
  const pageLoader = useBlockingLoader('page');


  const result: AvailableConstantsContext = {
    closestShaFormApi: undefined,
    selectedRow,
    dcm: undefined,
    metadataDispatcher: undefined,
    closestContextId,
    globalState,
    setGlobalState,
    httpClient,
    message,
    modal,
    pageLoader,
  };
  return result;
};

export const useAvailableConstantsContextsNoRefresh = (): AvailableConstantsContext => {
  const baseContext = useBaseAvailableConstantsContexts();
  // get DataContext Manager
  const dcm = useDataContextManagerActionsOrUndefined();

  const parent = useParentOrUndefined();
  const metadataDispatcher = useMetadataDispatcher();
  const form = useShaFormInstanceOrUndefined();
  const closestShaFormApi = parent?.formApi ?? form?.getPublicFormApi();
  return { ...baseContext, closestShaFormApi, dcm, metadataDispatcher };
};

export const useAvailableConstantsContexts = (): AvailableConstantsContext => {
  const baseContext = useBaseAvailableConstantsContexts();
  // get DataContext Manager
  const dcm = useDataContextManagerOrUndefined();

  const metadataDispatcher = useMetadataDispatcher();

  useShaFormDataUpdate();
  useComponentApiUpdate();

  const parent = useParentOrUndefined();
  const form = useShaFormInstanceOrUndefined();
  const closestShaFormApi = parent?.formApi ?? form?.getPublicFormApi();
  return { ...baseContext, closestShaFormApi, dcm, metadataDispatcher };
};

export type WrapConstantsDataArgs<TValues extends object = object> = GetAvailableConstantsDataArgs<TValues> & {
  fullContext: AvailableConstantsContext;
};

const EMPTY_DATA = {};

const getArguments = (args: object[] | object): unknown[] => {
  const fArgs = Array.isArray(args) && args.length === 1
    ? args[0] as object
    : !Array.isArray(args)
      ? args
      : undefined;

  if (isHasPropsAccessor(fArgs)) {
    return Array.from(fArgs._propAccessors, ([name, accessor]: [string, () => unknown]) => {
      const resolved = accessor();
      const value = isHasDataGetter(resolved)
        ? resolved.getData()
        : resolved;
      return { [name]: value };
    });
  }

  const values = Array.isArray(fArgs) ? fArgs : Object.values(fArgs ?? {});
  return values.map((value: unknown) => (isHasDataGetter(value) ? value.getData() : value));
};

export const wrapConstantsData = <TValues extends object = object>(args: WrapConstantsDataArgs<TValues>): ProxyPropertiesAccessors<IApplicationContext<TValues>> => {
  const { topContextId, shaForm, fullContext, queryStringGetter } = args;
  const { closestShaFormApi: closestShaForm,
    selectedRow,
    dcm,
    closestContextId,
    globalState,
    setGlobalState,
    httpClient,
    message,
    metadataDispatcher,
    modal,
    pageLoader,
  } = fullContext;
  const shaFormApi = (shaForm?.getPublicFormApi() ?? closestShaForm) as IFormApi<TValues> | undefined;

  const pageContext = dcm?.getPageContext()?.getFull();
  const webStorageContext = dcm?.getNearestDataContext(SheshaCommonContexts.WebStorageContext, 'storage')?.getFull();
  const application = dcm?.getDataContext(SheshaCommonContexts.ApplicationContext);
  const applicationData = application?.getData() as IApplicationApi | undefined;

  const accessors: ProxyPropertiesAccessors<IApplicationContext<TValues>> = {
    user: () => applicationData?.user ?? { isLoggedIn: false },
    actions: () => ({
      callApi: httpClient,
      showMessage: message,
      showDialog: modal.showForm,
      showConfirmation: modal.confirm,
      navigateToUrl: applicationData?.navigator.navigateToUrl,
      navigateToForm: applicationData?.navigator.navigateToForm,
    }),
    utils: () => ({
      evaluateString,
      saveAs: (d, f) => FileSaver(d, f),
      moment,
      modal,
      getFormUrl: applicationData?.navigator.getFormUrl,
      prepareUrl: applicationData?.navigator.prepareUrl,
    }),
    application: () => {
      // get application context
      return applicationData;
    },
    metadataDispatcher: () => metadataDispatcher,
    contexts: () => {
      const tcId = !isNullOrWhiteSpace(topContextId) ? topContextId : closestContextId;
      return isDefined(dcm)
        ? { ...dcm.getDataContextsData(tcId) }
        : undefined;
    },
    page: () => {
      // get page context
      return {
        state: pageContext,
        location: typeof window !== 'undefined' ? window.location : undefined,
        showLoader: pageLoader.showLoader,
        hideLoaders: pageLoader.hideLoaders,
      } as IPageApi;
    },
    pageContext: () => pageContext,
    storage: () => webStorageContext,
    selectedRow: () => selectedRow,
    globalState: () => globalState,
    setGlobalState: () => setGlobalState,
    moment: () => moment,
    http: () => httpClient,
    message: () => message,
    modal: () => modal,
    fileSaver: () => FileSaver,
    data: () => (shaFormApi?.data ?? EMPTY_DATA) as TValues,
    form: () => shaFormApi,
    query: () => queryStringGetter?.() ?? {},
    initialValues: () => shaFormApi?.initialValues,
    parentFormValues: () => shaFormApi?.parentFormValues,
    // don't delete this as is used for debug the proxied data from the form scripts
    test: () => ({ getArguments }),
  };
  return accessors;
};

const useWrapAvailableConstantsData = (fullContext: AvailableConstantsContext, args: GetAvailableConstantsDataArgs = {}, additionalData?: object): IApplicationContext => {
  const accessors = wrapConstantsData({ fullContext, ...args });

  const contextProxyRef = useRef<TypedProxy<IApplicationContext>>(undefined);
  if (!isDefined(contextProxyRef.current))
    contextProxyRef.current = makeObservableProxy<IApplicationContext>(accessors);
  else
    contextProxyRef.current.refreshAccessors(accessors);

  contextProxyRef.current.setAdditionalData(additionalData ?? {});

  return contextProxyRef.current;
};

/**
 * Use this method if you need connect to Application data without re-rendeting if DataContextx changed
 * @param args arguments
 * @returns Application contexts
 */
export const useAvailableConstantsDataNoRefresh = (args: GetAvailableConstantsDataArgs = {}, additionalData?: object): IApplicationContext => {
  const fullContext = useAvailableConstantsContextsNoRefresh();
  var result = useWrapAvailableConstantsData(fullContext, args, additionalData);
  return result;
};

/**
 * Use this method if you need coonect to Application data re-rendeting if DataContexts changed
 * @param args arguments
 * @returns Application contexts
 */
export const useAvailableConstantsData = (args: GetAvailableConstantsDataArgs = {}, additionalData?: object): IApplicationContext => {
  const fullContext = useAvailableConstantsContexts();
  var result = useWrapAvailableConstantsData(fullContext, args, additionalData);
  return result;
};

export const useApplicationContextData = (): object | undefined => {
  return useDataContextManagerActionsOrUndefined()
    ?.getDataContext(SheshaCommonContexts.ApplicationContext)
    ?.getData();
};

export const getReadOnlyBool = (editMode: EditMode | undefined, parentReadOnly: boolean): boolean => {
  return (
    editMode === false || // check exact condition
    editMode === 'readOnly' ||
    ((editMode === 'inherited' || editMode === undefined || editMode === true) && // check exact condition
      parentReadOnly)
  );
};

export const isCommonContext = (name: string): boolean => {
  const r = RootContexts;
  return r.filter((i) => i === name).length > 0;
};

const extractReadOnly = (data: unknown): boolean | undefined => {
  return isDefined(data) && typeof data === 'object' && 'readOnly' in data && typeof (data.readOnly) === 'boolean' ? data.readOnly : undefined;
};
const extractDisabled = (data: unknown): boolean | undefined => {
  return isDefined(data) && typeof data === 'object' && 'disabled' in data && typeof (data.disabled) === 'boolean' ? data.disabled : undefined;
};

export const getParentDisabled = (parent: IParentProviderProps | undefined): boolean => {
  return extractDisabled(parent?.model) ?? false;
};

export const getParentReadOnly = (parent: IParentProviderProps | undefined, allData: IApplicationContext): boolean => {
  const formMode = allData.form?.formMode;
  return extractReadOnly(parent?.model) ?? (parent?.formMode === 'readonly' || formMode === 'readonly');
};

const getContainerNames = (toolboxComponent: IToolboxComponent): string[] => {
  return toolboxComponent.customContainerNames
    ? [...(toolboxComponent.customContainerNames ?? [])]
    : ['components'];
};

const getSubContainers = (component: IConfigurableFormComponent, componentRegistration: IToolboxComponent | undefined): IComponentsContainer[] => {
  const customContainerNames = componentRegistration?.customContainerNames || [];
  let subContainers: IComponentsContainer[] = [];
  customContainerNames.forEach((containerName) => {
    const containerValue = unsafeGetValueByPropertyName(component, containerName);
    const containers = isDefined(containerValue)
      ? Array.isArray(containerValue)
        ? containerValue.every((c) => isComponentsContainer(c))
          ? containerValue
          : containerValue.every((c) => isConfigurableFormComponent(c))
            ? [{ id: component.id, components: containerValue }]
            : undefined
        : isComponentsContainer(containerValue)
          ? [containerValue]
          : undefined
      : undefined;
    if (containers) subContainers = [...subContainers, ...containers];
  });
  const standardComponents = unsafeGetValueByPropertyName(component, "components");
  if (isDefined(standardComponents))
    subContainers.push({ id: component.id, components: standardComponents as IConfigurableFormComponent[] });
  return subContainers;
};

/**
 * Convert components tree to flat structure.
 * In flat structure we store components settings and their relations separately:
 * allComponents - dictionary (key:value) of components. key - Id of the component, value - conponent settings
 * componentRelations - dictionary of component relations. key - id of the container, value - ordered list of subcomponent ids
 */
export const componentsTreeToFlatStructure = (
  toolboxComponents: IToolboxComponents,
  components: IConfigurableFormComponent[],
): IFlatComponentsStructure => {
  const result: IFlatComponentsStructure = getEmptyFlatMarkup();

  const processComponent = (component: IConfigurableFormComponent, parentId: string): void => {
    result.parents[component.id] = parentId;


    // prepare component runtime
    result.allComponents[component.id] = {
      ...component,
      parentId,
    };

    const level = result.componentRelations[parentId] ?? [];
    level.push(component.id);
    result.componentRelations[parentId] = level;

    if (component.type) {
      const componentRegistration = toolboxComponents[component.type];
      if (isDefined(componentRegistration)) {
        // custom containers
        const subContainers = getSubContainers(component, componentRegistration);

        subContainers.forEach((subContainer) => {
          // containers of their own (a tab, a column) lead up to their component, as nested custom containers do below
          if (!isDefined(result.parents[subContainer.id]))
            result.parents[subContainer.id] = component.id;
          if (isDefined(subContainer.components)) {
            subContainer.components.forEach((c) => {
              processComponent(c, subContainer.id);
            });
          }
        });
      }

      // Handle nested custom containers inside array items (e.g., stepFooter inside steps)
      // Generic approach: look for any property that is a container (has id and components)
      if (componentRegistration?.customContainerNames) {
        componentRegistration.customContainerNames.forEach((containerName) => {
          const containerData = unsafeGetValueByPropertyName(component, containerName);
          if (Array.isArray(containerData)) {
            containerData.forEach((item: unknown) => {
              if (isDefined(item) && typeof item === 'object') {
                // Check all properties of the item for nested containers
                Object.keys(item).forEach((key) => {
                  const prop = (item as Record<string, unknown>)[key];
                  if (isComponentsContainer(prop)) {
                    if (!isDefined(result.parents[prop.id]))
                      result.parents[prop.id] = component.id;

                    prop.components.forEach((c) => {
                      processComponent(c, prop.id);
                    });
                  }
                });
              }
            });
          }
        });
      }
    }
  };

  if (isDefined(components)) {
    components.forEach((component) => {
      processComponent(component, ROOT_COMPONENT_KEY);
    });
  }

  return result;
};

const getParentComponentOrUndefined = (markup: IFlatComponentsStructure, id: string): IConfigurableFormComponent | undefined => {
  let parentId = markup.parents[id];
  while (!isNullOrWhiteSpace(parentId)) {
    const component = markup.allComponents[parentId];

    if (isDefined(component) && component.id === id)
      throw new Error(`Component with id ${id} has itself as a parent`);

    if (isConfigurableFormComponent(component)) return component;
    parentId = markup.parents[parentId];
  }

  return undefined;
};

export const getComponentsChain = (markup: IFlatComponentsStructure, id: string): IConfigurableFormComponent[] => {
  try {
    const result: IConfigurableFormComponent[] = [];
    const component = markup.allComponents[id];
    if (!isConfigurableFormComponent(component))
      return result;

    let currentComponent: IConfigurableFormComponent | undefined = component;
    while (isDefined(currentComponent)) {
      result.push(currentComponent);

      currentComponent = getParentComponentOrUndefined(markup, currentComponent.id);
    }
    return result.reverse();
  } catch (error) {
    console.error(`getComponentsChain FAILED for '${id}'`, error);
    throw error;
  }
};

export const isComponentVisibleItself = (c: Omit<IConfigurableFormComponent, "type" | "id">, allData: object): boolean => {
  const visibleJs = getStringPropertyOrUndefined(c, "visibleJs");
  const visibleFixed: IPropertySetting<boolean> | undefined = !isNullOrWhiteSpace(visibleJs)
    ? { _mode: 'code', _code: visibleJs }
    : isPropertySettings<boolean>(c.visible) // already converted
      ? c.visible
      : typeof (c.visible) === "boolean"
        ? { _mode: 'value', _value: c.visible }
        : undefined;

  const componentWithActualProps = getActualModel('', { ...c, visible: visibleFixed }, allData, undefined, (name) => name === "hidden" || name === "visible" || name === "visibleJs");

  const { visible, hidden } = componentWithActualProps;

  return isDefined(visible)
    ? visible
    : hidden !== true;
};

/**
 * Check if a component is hidden based on visibility of all its parents and its own visibility
 * @param markup
 * @param id
 */
export const isComponentHidden = (markup: IFlatComponentsStructure, id: string, allData: object): boolean => {
  const chain = getComponentsChain(markup, id);
  const isVisible = chain.every((c) => isComponentVisibleItself(c, allData));
  return !isVisible;
};

export const findComponent = (markup: IFlatComponentsStructure, predicate: (component: IConfigurableFormComponent) => boolean): IConfigurableFormComponent | undefined => {
  for (const key in markup.allComponents) {
    if (markup.allComponents.hasOwnProperty(key)) {
      const component = markup.allComponents[key];
      if (isConfigurableFormComponent(component) && predicate(component))
        return component;
    }
  }
  return undefined;
};

export const foreachComponent = (markup: IFlatComponentsStructure, callback: (component: IConfigurableFormComponent) => void): void => {
  for (const key in markup.allComponents) {
    if (markup.allComponents.hasOwnProperty(key)) {
      const component = markup.allComponents[key];
      if (isConfigurableFormComponent(component))
        callback(component);
    }
  }
};

export const upgradeComponent = (
  componentModel: IConfigurableFormComponent,
  definition: IToolboxComponent,
  formSettings: IFormSettings | undefined,
  flatStructure: IFlatComponentsStructure,
  isNew?: boolean,
): IConfigurableFormComponent => {
  if (!definition.migrator) return componentModel;

  const migrator = new Migrator<IConfigurableFormComponent, IConfigurableFormComponent, SettingsMigrationContext>();
  const fluent = definition.migrator(migrator);
  const versionedModel = { ...componentModel, version: componentModel.version ?? -1 };
  const model = fluent.migrator.upgrade(versionedModel, {
    isNew: isNew ?? false,
    formSettings,
    flatStructure,
    componentId: versionedModel.id,
  });
  return model;
};

export const upgradeComponents = (
  toolboxComponents: IToolboxComponents,
  formSettings: IFormSettings | undefined,
  flatStructure: IFlatComponentsStructure,
  isNew?: boolean,
): IFlatComponentsStructure => {
  const { allComponents } = flatStructure;
  for (const key in allComponents) {
    if (allComponents.hasOwnProperty(key)) {
      const component = allComponents[key] as IConfigurableFormComponent;

      const componentDefinition = toolboxComponents[component.type];
      if (componentDefinition) {
        allComponents[key] = upgradeComponent(component, componentDefinition, formSettings, flatStructure, isNew);
      }
    }
  }
  return formCleanups(flatStructure);
};

//#region Migration utils

export const getChildComponents = (componentId: string, context: SettingsMigrationContext, componentType: string, deep: boolean = false): IConfigurableFormComponent[] => {
  const result: IConfigurableFormComponent[] = [];
  const { allComponents, componentRelations, parents } = context.flatStructure;

  // Raw containers (e.g. tab panes) are linked to their parent only via `parents`
  // and are missing from the parent's `componentRelations` - index those edges
  // so deep search can descend through them (dataContext → tabs → pane → datatable).
  const rawChildren = new Map<string, string[]>();
  Object.entries(parents).forEach(([childId, parentId]) => {
    if (isNullOrWhiteSpace(parentId) || componentRelations[parentId]?.includes(childId) === true)
      return;
    const list = rawChildren.get(parentId);
    if (list)
      list.push(childId);
    else
      rawChildren.set(parentId, [childId]);
  });

  const childrenOf = (id: string): string[] => [
    ...(componentRelations[id] ?? []),
    ...(rawChildren.get(id) ?? []),
  ];

  const visited = new Set<string>();
  const visit = (ownerId: string): void => {
    if (visited.has(ownerId))
      return;
    visited.add(ownerId);

    childrenOf(ownerId).forEach((childId) => {
      const component = allComponents[childId];
      if (isConfigurableFormComponent(component) && component.type === componentType)
        result.push(component);
      // recurse even for raw containers - they have no `allComponents` entry
      // but their children are listed under their own id
      if (deep)
        visit(childId);
    });
  };

  visit(componentId);
  return result;
};

export const getClosestComponent = (componentId: string, context: SettingsMigrationContext, componentType: string): IConfigurableFormComponent | null => {
  const { allComponents, parents } = context.flatStructure;

  const parentIdOf = (id: string): string | undefined => {
    const entry = allComponents[id];
    return isDefined(entry) ? entry.parentId : parents[id];
  };

  let parentId = parentIdOf(componentId);
  while (!isNullOrWhiteSpace(parentId)) {
    const component = allComponents[parentId];
    if (isDefined(component)) {
      if (isConfigurableFormComponent(component) && component.type === componentType)
        return component;
      parentId = component.parentId ?? parents[parentId];
    } else {
      // raw container (e.g. tab pane) recorded only in `parents` - keep walking up
      parentId = parents[parentId];
    }
  }

  return null;
};

export const getClosestTableId = (context: SettingsMigrationContext): string | null => {
  const table = getClosestComponent(context.componentId, context, 'dataContext');
  if (!table)
    return null;

  const uniqueStateId = unsafeGetValueByPropertyName(table, "uniqueStateId");
  return typeof (uniqueStateId) === "string" && !isNullOrWhiteSpace(uniqueStateId)
    ? uniqueStateId
    : table.propertyName ?? null;
};

//#endregion

/** Convert flat components structure to a component tree */
export const componentsFlatStructureToTree = (
  toolboxComponents: IToolboxComponents,
  flat: IFlatComponentsStructure,
): IConfigurableFormComponent[] => {
  const tree: IConfigurableFormComponent[] = [];

  const processComponent = (container: IConfigurableFormComponent[], ownerId: string): void => {
    const componentIds = flat.componentRelations[ownerId];

    if (!componentIds) return;

    const ownerComponent = flat.allComponents[ownerId];

    const staticContainerIds: string[] = [];
    // Track nested container ids that should be handled separately (e.g., stepFooter)
    const nestedContainerMap: Map<string, { parent: unknown; property: string }> = new Map();
    if (ownerComponent) {
      const ownerDefinition = isConfigurableFormComponent(ownerComponent) && ownerComponent.type
        ? toolboxComponents[ownerComponent.type]
        : undefined;

      if (isDefined(ownerDefinition) && ownerDefinition.customContainerNames) {
        ownerDefinition.customContainerNames.forEach((sc) => {
          const subContainer = unsafeGetValueByPropertyName(ownerComponent, sc);
          if (isDefined(subContainer)) {
          // container with id
            if (isObjectWithStringId(subContainer))
              staticContainerIds.push(subContainer.id);
            // container without id (array of components)
            if (Array.isArray(subContainer))
              subContainer.forEach((c: unknown) => {
                if (isObjectWithStringId(c))
                  staticContainerIds.push(c.id);
                // Track nested containers inside array items (generic approach)
                if (isDefined(c) && typeof c === 'object') {
                  Object.keys(c).forEach((key) => {
                    const prop = (c as Record<string, unknown>)[key];
                    if (isComponentsContainer(prop)) {
                      nestedContainerMap.set(prop.id, { parent: c, property: key });
                    }
                  });
                }
              });
          }
        });
      }
    }

    // iterate all component ids on the current level
    componentIds.forEach((id) => {
      // Skip nested container ids (they'll be handled separately)
      if (nestedContainerMap.has(id))
        return;

      // extract current component and add to hierarchy
      const component: Record<string, unknown> = { ...flat.allComponents[id] };
      if (!isConfigurableFormComponent(component))
        return;
      if (!staticContainerIds.includes(id))
        container.push(component);

      //  process all childs if any
      if (id in flat.componentRelations && !staticContainerIds.includes(id)) {
        const childComponents: IConfigurableFormComponent[] = [];
        processComponent(childComponents, id);

        (component as unknown as Record<string, unknown>)['components'] = childComponents;
      }

      // note: this function may be called for custom container without type
      if (component.type) {
        const componentRegistration = toolboxComponents[component.type];

        const customContainers = componentRegistration?.customContainerNames || [];
        customContainers.forEach((containerName) => {
          const processContainer = (container: IComponentsContainer): IComponentsContainer => {
            const childComponents: IConfigurableFormComponent[] = [];
            processComponent(childComponents, container.id);
            return { ...container, components: childComponents };
          };

          const childContainers = unsafeGetValueByPropertyName(component, containerName);
          if (isDefined(childContainers)) {
            if (Array.isArray(childContainers)) {
              (component as unknown as Record<string, unknown>)[containerName] = childContainers.map((c: unknown) => {
                if (!isComponentsContainer(c)) return c as IComponentsContainer;
                const processed = processContainer(c);
                // Handle nested containers inside array items (generic approach)
                const containerWithNested = processed as unknown as Record<string, unknown>;
                Object.keys(containerWithNested).forEach((key) => {
                  const prop = containerWithNested[key];
                  if (isComponentsContainer(prop)) {
                    const nestedComponents: IConfigurableFormComponent[] = [];
                    processComponent(nestedComponents, prop.id);
                    containerWithNested[key] = { ...prop, components: nestedComponents };
                  }
                });
                return processed;
              });
            } else if (isComponentsContainer(childContainers))
              (component as unknown as Record<string, unknown>)[containerName] = processContainer(childContainers);
            else
              throw new Error(`Unknown container type: ${typeof childContainers}`, childContainers);
          }
        });
      }
    });
  };

  processComponent(tree, ROOT_COMPONENT_KEY);

  return tree;
};

export const upgradeComponentsTree = (
  toolboxComponents: IToolboxComponents,
  formSettings: IFormSettings,
  components: IConfigurableFormComponent[],
): IConfigurableFormComponent[] => {
  const flatStructure = componentsTreeToFlatStructure(toolboxComponents, components);
  const upgradedFlatStructure = upgradeComponents(toolboxComponents, formSettings, flatStructure);
  return componentsFlatStructureToTree(toolboxComponents, upgradedFlatStructure);
};

class StaticMustacheTag {
  #value: string;

  constructor(value: string) {
    this.#value = value;
  }

  toEscapedString(): string {
    return `{{${this.#value}}}`;
  }

  toString(): string {
    return `{{{${this.#value}}}}`;
  }
}

type MomentProto = {
  toString(): string;
};

/**
 * Evaluates the string using Mustache template.
 *
 * Given a the below expression
 * const expression =  'My name is {{name}}';
 *
 * and the below data
 *  const data = { name: 'John', surname: 'Dow' };
 *  evaluateString()
 * the expression below
 *   evaluateString(expression, data);
 * The below expression will return 'My name is John';
 *
 * @param template - string template
 * @param data - data to use to evaluate the string
 * @returns {string} evaluated string
 */
export const evaluateString = (template: string = '', data: object, skipUnknownTags: boolean = false): string => {
  const prototype = moment.prototype as MomentProto;
  // store moment toString function to get ISO format of datetime
  const toString = prototype.toString;
  prototype.toString = function (this: moment.Moment) {
    return this.format('YYYY-MM-DDTHH:mm:ss');
  };

  try {
    if (!template || typeof template !== 'string')
      return template;

    // Backward compatibility: upgrade legacy single-brace accessors ({data.id}) to Mustache
    // tags ({{data.id}}) so older form configs keep resolving after the move to Mustache.
    const normalizedTemplate = normalizeSingleBraceAccessor(template);

    // The function throws an exception if the expression passed doesn't have a corresponding curly braces
    try {
      const view: IAnyObject = {
        ...data,
        // adding a function to the data object that will format datetime
        dateFormat: function () {
          return function (timestamp: unknown, render: (renderArgs: unknown) => string) {
            return new Date(render(timestamp).trim()).toLocaleDateString('en-us', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            });
          };
        },
      };

      if (skipUnknownTags) {
        normalizedTemplate.match(/{{\s*[\w\.]+\s*}}/g)?.forEach((x) => {
          const mathes = x.match(/[\w\.]+/);
          const tag = mathes && mathes.length > 0
            ? mathes[0]
            : undefined;

          if (isNullOrWhiteSpace(tag))
            return;
          const parts = tag.split('.');
          const field = parts.pop();
          if (isNullOrWhiteSpace(field))
            return;

          const container = parts.reduce((level: IAnyObject, key: string) => {
            return level.hasOwnProperty(key)
              ? level[key] as IAnyObject
              : (level[key] = {} as IAnyObject);
          }, view);
          if (!container.hasOwnProperty(field)) {
            container[field] = new StaticMustacheTag(tag);
          }
        });

        const escape = (value: unknown | StaticMustacheTag): string => {
          return value instanceof StaticMustacheTag
            ? value.toEscapedString()
            : Mustache.escape(unproxyValue(value)); // unwrap proxy value
        };

        return Mustache.render(normalizedTemplate, view, undefined, { escape });
      } else {
        const unwrapEscape = (value: unknown): string => {
          return Mustache.escape(unproxyValue(value)?.toString()); // unwrap proxy value
        };
        return Mustache.render(normalizedTemplate, view, undefined, { escape: unwrapEscape });
      }
    } catch (error) {
      console.warn('evaluateString ', error);
      return template;
    }
  } finally {
    // restore moment toString function
    prototype.toString = toString;
  }
};

/**
 * Evaluates the string using Mustache template. Same as {evaluateString} except it allows you to pass an array of
 * objects that can be used to evaluate one string using multiple objects like data1, data2, data3... which can have conflicting keys
 *
 * Given a the below expression
 * ```typescript
 *  const expression =  'My name is {{person.name}} {{person.surname}}. I work at {{company.name}}';
 *
 *  // and the below data
 *  const mappings = [{
 *      match: 'person',
 *      data: { name: 'John', surname: 'Dow' }
 *    },
 *      match: 'company',
 *      data: { name: 'Boxfusion' }
 *    {
 *  }]
 *
 *  const data = { name: 'John', surname: 'Dow' };
 *  const company = { name: 'Boxfusion' };
 *
 *  // the expression below
 *  const evaluatedString = evaluateString(expression, mappings);
 *  // will yield
 *  'My name is John Doe. I work at Boxfusion';
 * ```
 *
 * @param template - string template
 * @param data - data to use to evaluate the string
 * @returns {string} evaluated string
 */
export const evaluateComplexString = (expression: string, mappings: IMatchData[]): string => { // TODO (V1): merge with evaluateComplexStringWithResult
  if (isNullOrWhiteSpace(expression))
    return expression;
  const matches = new Set([...expression.matchAll(/\{\{(?:(?!}}).)*\}\}/g)].flat());

  let result = expression;

  Array.from(matches).forEach((matched) => {
    mappings.forEach(({ match, data }) => {
      if (matched.includes(`{{${match}`)) {
        // When the match = "", we wanna send data as it is as that would mean that the expression doe nto use dot notation
        // This is useful for backward compatibility
        // Initially expression would simply be {{expression}} and they wou be evaluated against formData
        // But dynamic expression now can use formData and globalState, so as a result the expressions need to use dot notation
        const evaluatedValue = evaluateString(matched, match ? { [match]: data } : isDefined(data) && typeof (data) === "object" ? data : {});

        result = result.replaceAll(matched, evaluatedValue);
      }
    });
  });

  return result;
};

export interface IEvaluateComplexStringResult {
  result: ExpressionNodeValue;
  unevaluatedExpressions: string[] | undefined;
  success: boolean;
}

/**
 * Evaluates the string using Mustache template. Same as {evaluateComplexString} except it returns the result
 * with a flag indicating if evaluation was successful.
 *
 * A successful evaluation is the one in which not all the expressions were evaluated
 *
 * Given a the below expression
 * ```typescript
 *  const expression =  'My name is {{person.name}} {{person.surname}}. I work at {{company.name}}';
 *
 *  const expression2 =  'My name is {{person.name}} {{person.surname}}. I work at {{someCompany.name}}';
 *
 *  // and the below data
 *  const mappings = [{
 *      match: 'person',
 *      data: { name: 'John', surname: 'Dow' }
 *    },
 *      match: 'company',
 *      data: { name: 'Boxfusion' }
 *    {
 *  }]
 *
 *  const data = { name: 'John', surname: 'Dow' };
 *  const company = { name: 'Boxfusion' };
 *
 *
 *
 *  // the expression below
 *  const evaluatedStringResult = evaluateString(expression, mappings);
 *  // will yield
 *  { result: 'My name is John Doe. I work at Boxfusion', success: true }
 *
 *  // However, the the below expression
 * const evaluatedStringResults = evaluateString(expression2, mappings);
 * will yield
 *
 * { result: 'My name is John Doe. I work at {{someCompany.name}}', success: false }
 *
 * // because {{someCompany.name}} could not be evaluated successfully
 * ```
 *
 * @param template - string template
 * @param data - data to use to evaluate the string
 * @returns {string} evaluated string
 */

// TODO (V1): merge with evaluateComplexString
// newer versions
export const evaluateComplexStringWithResult = (
  expression: string,
  mappings: IMatchData[],
  requireNonEmptyResult: boolean,
): IEvaluateComplexStringResult => {
  if (isNullOrWhiteSpace(expression))
    return { result: expression, success: true, unevaluatedExpressions: [] };

  const matches = new Set([...expression.matchAll(/\{\{(?:(?!}}).)*\}\}/g)].flat());

  let result = expression;

  let success = true;

  const unevaluatedExpressions: string[] = [];

  Array.from(matches).forEach((template) => {
    mappings.forEach(({ match, data }) => {
      if (template.includes(`{{${match}`)) {
        // When the match = "", we wanna send data as it is as that would mean that the expression doe nto use dot notation
        // This is useful for backward compatibility
        // Initially expression would simply be {{expression}} and they wou be evaluated against formData
        // But dynamic expression now can use formData and globalState, so as a result the expressions need to use dot notation

        const evaluatedValue = evaluateString(template, match ? { [match]: data } : isDefined(data) && typeof (data) === "object" ? data : {});

        if (requireNonEmptyResult && isNullOrWhiteSpace(evaluatedValue)) {
          success = false;
          unevaluatedExpressions.push(template);
        }

        result = result.replaceAll(template, evaluatedValue);
      }
    });
  });

  return { result, success, unevaluatedExpressions: Array.from(new Set(unevaluatedExpressions)) };
};

export const isComponentFiltered = (
  component: IConfigurableFormComponent,
  propertyFilter?: (name: string) => boolean,
): boolean => {
  if (propertyFilter && !isNullOrWhiteSpace(component.propertyName)) {
    const filteredOut = propertyFilter(component.propertyName);
    if (filteredOut === false) return false;
  }
  return true;
};

/**
 * Return field name for the antd form by a given expression
 *
 * @param expression field name in dot notation e.g. 'supplier.name' or 'fullName'
 */
export const getFieldNameFromExpression = (expression: string | undefined | null): string | string[] | undefined => {
  if (isNullOrWhiteSpace(expression)) return undefined;

  return expression.includes('.') ? expression.split('.') : expression;
};

export const getBoolean = (value: unknown): boolean => {
  if (typeof value == 'boolean') {
    return value;
  } else if (typeof (value) === 'string' && value.toLowerCase() === 'true') {
    return true;
  }
  return false;
};

export const hasBoolean = (value: unknown): boolean => {
  if (typeof value === 'boolean') {
    return true;
  } else if (typeof value === 'string') {
    return value.toLowerCase() === 'true' || value.toLowerCase() === 'false';
  }
  return false;
};

export type ValidationErrorCallback = (error?: string) => void;

export type ValidatorFunc = (rule: RuleObject, value: unknown, callback: ValidationErrorCallback) => Promise<void>;

type InternalValidatorFunc = (rule: InternalRuleItem, value: unknown, callback: ValidationErrorCallback, data: unknown) => Promise<void>;

const toValidationMessage = (error: unknown): string => error instanceof Error ? error.message : String(error);

/**
 * Runs a configured Custom Validator script and settles no matter how the script reports its result:
 * a returned promise (resolve = valid, reject = invalid), a synchronous `callback(error)` call, or a plain
 * return with neither, which counts as valid. The validation library alone waits forever for a script
 * that only calls `callback` on failure and returns nothing on success (#5073).
 *
 * Contract for asynchronous checks: return the promise. A `callback` made after the script has returned
 * is not awaited, because a script that returned nothing is already treated as complete.
 */
export const runCustomValidator = (validatorFunc: InternalValidatorFunc, rule: InternalRuleItem, value: unknown, data: unknown): Promise<void> =>
  new Promise<void>((resolve, reject) => {
    let settled = false;
    const settle = (error?: unknown): void => {
      if (settled) return;
      settled = true;
      if (isDefined(error) && error !== '') reject(toValidationMessage(error));
      else resolve();
    };

    let result: unknown;
    try {
      result = validatorFunc(rule, value, settle, data);
    } catch (error) {
      settle(error ?? 'Validation failed');
      return;
    }

    if (isPromise(result)) {
      result.then(() => settle(), (error: unknown) => settle(error ?? 'Validation failed'));
      return;
    }
    // no promise and no synchronous callback: the script finished without reporting a problem
    settle();
  });

export type ValidationError = {
  errors: ValidateError[];
  fields: Record<string, ValidateError[]>;
};
export const isValidationError = (value: unknown): value is ValidationError => isDefined(value) &&
  typeof value === 'object' &&
  'errors' in value && typeof (value.errors) === 'object' && Array.isArray(value.errors) && isNonEmptyArray(value.errors) &&
  'fields' in value && typeof (value.fields) === 'object';

/**
 * Return valudation rules for the specified form component
 */
export const getValidationRules = (component: IConfigurableFormComponent, options?: IFormValidationRulesOptions): RuleItem[] => {
  const { validate } = component;
  const rules: RuleItem[] = [];

  // A read-only or disabled field can never receive user input, so a `required` rule on it can
  // never be satisfied by the user - it would just block submission unconditionally. Skip it for
  // those interaction modes; the other rules (min/max/pattern/custom validator) still apply since
  // they only matter if/when the field does hold a value (e.g. one set programmatically).
  const canBeRequired = component.readOnly !== true && component.disabled !== true;

  if (validate) {
    if (validate.required === true && canBeRequired)
      rules.push({
        required: true,
        message: firstNonEmptyString(validate.message, MESSAGES.THIS_FIELD_IS_REQUIRED),
      });

    if (validate.minValue !== undefined)
      rules.push({
        min: validate.minValue,
        type: 'number',
      });

    if (validate.maxValue !== undefined)
      rules.push({
        max: validate.maxValue,
        type: 'number',
      });

    if (isDefined(validate.minLength))
      rules.push({
        min: validate.minLength,
        type: 'string',
      });

    if (isDefined(validate.maxLength))
      rules.push({
        max: validate.maxLength,
        type: 'string',
      });

    if (!isNullOrWhiteSpace(validate.validator) && options) {
      const validatorFunc = new Function('rule', 'value', 'callback', 'data', validate.validator) as InternalValidatorFunc;

      rules.push({
        asyncValidator: (rule, value) => {
          const formData = options.getFormData ? options.getFormData() : options.formData;
          return runCustomValidator(validatorFunc, rule, value, formData);
        },
      });
    }
  }

  return rules;
};

const DICTIONARY_ACCESSOR_REGEX = /(^[\s]*\{(?<key>[\w]+)\.(?<accessor>[^\}]+)\}[\s]*$)/;
const NESTED_ACCESSOR_REGEX = /((?<key>[\w]+)\.(?<accessor>[^\}]+))/;

/**
 * Remove zero-width space characters from a string.
 *
 * Unicode has the following zero-width characters:
 *  U+200B zero width space
 *  U+200C zero width non-joiner Unicode code point
 *  U+200D zero width joiner Unicode code point
 *  U+FEFF zero width no-break space Unicode code point
 * To remove them from a string in JavaScript, you can use a simple function:
 *
 * @see {@link https://stackoverflow.com/questions/11305797/remove-zero-width-space-characters-from-a-javascript-string} for further information
 */
export const removeZeroWidthCharsFromString = (value: string): string => {
  if (!value) return '';

  return value.replace(/[\u200B-\u200D\uFEFF]/g, '');
};

const evaluateValueInternal = (value: string, dictionary: IAnyObject, isRoot: boolean): unknown => {
  if (isNullOrWhiteSpace(value))
    return value;

  const match = value.match(isRoot ? DICTIONARY_ACCESSOR_REGEX : NESTED_ACCESSOR_REGEX);
  if (!match || !match.groups) return value;

  const { key, accessor } = match.groups;
  if (isNullOrWhiteSpace(key) || isNullOrWhiteSpace(accessor))
    return value;

  // check nested properties
  if (accessor.match(NESTED_ACCESSOR_REGEX)) {
    // try get value recursive
    return evaluateValueInternal(accessor, dictionary[key] as IAnyObject, false);
  } else {
    const container = dictionary[key];
    if (!isDefined(container)) return null;

    return (container as IAnyObject)[accessor];
  }
};

export const evaluateValue = (value: string, dictionary: object): unknown => {
  return evaluateValueInternal(value, dictionary as IAnyObject, true);
};

export const evaluateValueAsString = (value: string, dictionary: object): string | undefined => {
  const evaluated = evaluateValue(value, dictionary);
  return isDefined(evaluated) ? evaluated.toString() : undefined;
};

export const getComponentsFromMarkup = (markup: FormMarkup): IConfigurableFormComponent[] => {
  if (!isDefined(markup)) return [];
  return Array.isArray(markup)
    ? (markup as IConfigurableFormComponent[])
    : (markup as FormMarkupWithSettings).components;
};

export const getFromSettingsFromMarkup = (markup: FormMarkup): IFormSettings => {
  return Array.isArray(markup) || !Boolean(markup)
    ? DEFAULT_FORM_SETTINGS
    : (markup as FormMarkupWithSettings).formSettings;
};

/** backward compatibility */
export const getComponentsAndSettings = (markup: FormMarkup): FormMarkupWithSettings => {
  return {
    components: getComponentsFromMarkup(markup),
    formSettings: getFromSettingsFromMarkup(markup),
  };
};

type RulesDescriptor = Record<string, RuleItem | RuleItem[] | { type: 'object' | 'array'; fields?: RulesDescriptor }>;
export const isRuleItem = (rule: unknown): rule is RuleItem => isDefined(rule) && typeof rule === 'object' && "type" in rule && rule.type === 'object';
export const isRuleItemArray = (rule: unknown): rule is RuleItem[] => isDefined(rule) && Array.isArray(rule) && rule.every(isRuleItem);
export const isRuleItemOrArray = (rule: unknown): rule is RuleItem | RuleItem[] => isRuleItem(rule) || isRuleItemArray(rule);


export const getObjectRule = (rule: RuleItem | RuleItem[]): RuleItem | undefined => {
  if (Array.isArray(rule)) {
    return rule.find((rule) => rule.type === 'object');
  } else {
    return rule.type === 'object' ? rule : undefined;
  }
};

export const isRequired = (rule: RuleItem | RuleItem[]): boolean => {
  if (Array.isArray(rule)) {
    return rule.some(isRequiredRule);
  } else {
    return isRequiredRule(rule);
  }
};

type RequiredRule = RuleItem & { required: true };
const isRequiredRule = (rule: unknown): rule is RequiredRule => isDefined(rule) && typeof rule === 'object' && "required" in rule && rule.required === true;
const mergeRules = (rulesA: RuleItem[], rulesB: RuleItem[]): RuleItem[] => {
  const combined = [...rulesA, ...rulesB];
  const unique: RuleItem[] = [];

  combined.forEach((item) => {
    // Check if this item already exists in the 'unique' array
    const isDuplicate = unique.some((existing) => isEqual(existing, item));
    if (!isDuplicate) {
      unique.push(item);
    }
  });

  return unique;
};
export const setRuleAtPath = (rules: RulesDescriptor, path: string, rule: RuleItem | RuleItem[]): void => {
  const newRules: RuleItem[] = Array.isArray(rule) ? rule : [rule];
  const segments = path.split('.');
  let current: RulesDescriptor = rules;

  const isRequired = Array.isArray(rule) ? rule.some(isRequiredRule) : isRequiredRule(rule);

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i]!;
    const isLast = i === segments.length - 1;

    if (isLast) {
      // ---- Leaf: merge the rule ----
      const target = current[segment];
      if (isDefined(target)) {
        const currentLeaf = Array.isArray(target) ? target : [target];
        current[segment] = mergeRules(currentLeaf, newRules);
      } else
        current[segment] = [...newRules];
    } else {
      // ---- Intermediate: ensure an object/array container exists ----
      if (!current[segment]) {
        // Create a default object node with a `fields` child
        const newContainer: RuleItem = { type: 'object', fields: {} };
        current[segment] = newContainer;
      }

      // Ensure the node has a `fields` property to dive deeper
      const currentSegment = current[segment];
      if (isRuleItem(currentSegment)) {
        // propogate required flag. async-validator skips empty objects
        if (isRequired)
          currentSegment.required = true;

        if (!currentSegment.fields) {
          // If it's a rule without fields, we convert it to a container
          // (this keeps the existing type if present, but adds fields)
          const newFields: RulesDescriptor = {};
          current[segment] = {
            ...current[segment],
            fields: newFields,
          };
          current = newFields;
        } else
          current = currentSegment.fields;
      } else if (Array.isArray(currentSegment)) {
        const objectRule = currentSegment.find((rule) => rule.type === 'object');
        if (isDefined(objectRule)) {
          current = (objectRule.fields ??= {});
        } else {
          const newFields: RulesDescriptor = {};
          currentSegment.push({ type: 'object', fields: newFields });
          current = newFields;
        }
      } else
        // Cannot traverse – invalid structure; abort this path
        return;
    }
  }
};

type ValidationSettings = {
  rules: Rules;
  friendlyNames: Record<string, string | ReactNode>;
};


export const getFormValidationSettings = <TData extends object = object>(markup: FormMarkup, values: TData, options: IFormValidationRulesOptions): ValidationSettings => {
  const components = getComponentsFromMarkup(markup);

  const designerComponents: IToolboxComponents = Object.fromEntries(getComponentDefinitions());

  const flatStructure = componentsTreeToFlatStructure(designerComponents, components);

  // migrate components to last version
  const formSettings = getFromSettingsFromMarkup(markup);
  const upgradedFlatStructure = upgradeComponents(designerComponents, formSettings, flatStructure);

  const rules: Rules = {};
  const friendlyNames: Record<string, string | ReactNode> = {};
  for (const key in upgradedFlatStructure.allComponents) {
    if (upgradedFlatStructure.allComponents.hasOwnProperty(key)) {
      const item = upgradedFlatStructure.allComponents[key];

      if (isConfigurableFormComponent(item)) {
        if (!isNullOrWhiteSpace(item.propertyName) && isDefined(item.label))
          friendlyNames[item.propertyName] = item.label;

        // TODO: pass all contexts
        const hidden = isComponentHidden(upgradedFlatStructure, item.id, { ...options.appContext, data: values });
        if (!hidden) {
          if (!isNullOrWhiteSpace(item.propertyName)) {
            const itemRules = getComponentValidationRules(item, { ...options, getFormData: () => values }) as RuleItem[];
            if (isNonEmptyArray(itemRules)) {
              setRuleAtPath(rules, item.propertyName, itemRules);
            }
          }

          // handle complex validation
          const complexRules = getComponentComplexValidationRules(item, { ...options, getFormData: () => values });
          if (isDefined(complexRules)) {
            for (const key in complexRules) {
              if (complexRules.hasOwnProperty(key)) {
                const rule = complexRules[key];
                if (isNonEmptyArray(rule)) {
                  setRuleAtPath(rules, key, rule as RuleItem[]);
                }
              }
            }
          }
        }
      }
    }
  }

  return {
    rules,
    friendlyNames,
  };
};

export type EnhancedValidateError = ValidateError & {
  fieldLabel?: string | ReactNode;
  path?: ValidationNodeRef[];
};

export const getFormMarkup = <Args extends FormMarkupFactoryArgs = FormMarkupFactoryArgs>(markupOrFactory: FormMarkup | FormMarkupFactory | undefined, args: Args): FormMarkup | undefined => {
  return typeof markupOrFactory === 'function'
    ? markupOrFactory(args)
    : markupOrFactory;
};

export const validateConfigurableComponentSettings = (markup: FormMarkup, values: Values, options: IFormValidationRulesOptions<Values>): Promise<Values> => {
  const validationSettings = getFormValidationSettings(markup, values, options);
  const validator = new RawAsyncValidator(validationSettings.rules);
  return validator.validate(values, undefined, (errors, _fields) => {
    if (isDefined(errors)) {
      errors.forEach((error) => {
        const errorWithFriendlyName = error as EnhancedValidateError;

        if (!isNullOrWhiteSpace(errorWithFriendlyName.field) && !isDefined(errorWithFriendlyName.fieldLabel))
          errorWithFriendlyName.fieldLabel = validationSettings.friendlyNames[errorWithFriendlyName.field];
      });
    }
  });
};

export const getContextualConfigurableActionGetter = (flatStructure: IFlatComponentsStructure, componentGetter: FormDesignerComponentGetter): ContextConfigurableActionGetter => {
  const result: ContextConfigurableActionGetter = <TArguments extends ActionParametersDictionary = ActionParametersDictionary>({ componentId, owner, name }: IGetContextualConfigurableActionPayload) => {
    const chain = getComponentsChain(flatStructure, componentId).reverse();

    for (const component of chain) {
      const definition = componentGetter(component.type);
      if (isDefined(definition) && component.id === owner && isNonEmptyArray(definition.actions)) {
        const action = definition.actions.find((action) => action.name === name);
        if (isDefined(action))
          return action as IConfigurableActionDescriptor<TArguments>;
      }
    }
    return null;
  };
  return result;
};

export function linkComponentToModelMetadata<TModel extends IConfigurableFormComponent>(
  component: IToolboxComponent<TModel>,
  model: TModel,
  metadata: IPropertyMetadata,
): TModel {
  let mappedModel = model;

  // map standard properties
  if (!isNullOrWhiteSpace(metadata.label)) mappedModel.label = metadata.label;
  if (!isNullOrWhiteSpace(metadata.description)) mappedModel.description = metadata.description;

  // map configurable properties
  if (metadata.readonly === true) mappedModel.editMode = 'readOnly';
  if (metadata.isVisible === false) mappedModel.hidden = true;
  if (!mappedModel.validate)
    mappedModel.validate = {};

  if (isDefined(metadata.max)) mappedModel.validate.maxValue = metadata.max;
  if (isDefined(metadata.min)) mappedModel.validate.minValue = metadata.min;
  if (isDefined(metadata.maxLength)) mappedModel.validate.maxLength = metadata.maxLength;
  if (isDefined(metadata.minLength)) mappedModel.validate.minLength = metadata.minLength;
  if (metadata.required === true) mappedModel.validate.required = true;
  if (!isNullOrWhiteSpace(metadata.validationMessage)) mappedModel.validate.message = metadata.validationMessage;

  // map component-specific properties
  if (component.linkToModelMetadata) mappedModel = component.linkToModelMetadata(mappedModel, metadata);

  return mappedModel;
}

export function getComponentModelFromMetadata<TModel extends IConfigurableFormComponent>(
  component: IToolboxComponent<TModel>,
  model: TModel,
  metadata: IPropertyMetadata,
): TModel {
  // make copy of component model but with undefined values
  let m = deepCopyViaJson(model) as Record<string, unknown>;
  for (const key in m)
    if (Object.hasOwn(m, key))
      m[key] = undefined;

  // apply metadata
  m = linkComponentToModelMetadata(component, m as TModel, metadata) as Record<string, unknown>;

  // remove fields with undefined values
  for (const key in m)
    if (Object.hasOwn(m, key))
      if (m[key] === undefined)
        delete m[key];

  return m as TModel;
};

export function updateComponentModelFromMetadata<TModel extends IConfigurableFormComponent>(
  component: IToolboxComponent<TModel>,
  model: TModel,
  metadata: IPropertyMetadata,
): TModel {
  const mm = getComponentModelFromMetadata(component, model, metadata);
  const m = deepMergeValues(mm, model, deepMergeSkipUndefinedFunc);
  return m;
};

export type ProcessingFunc = (child: IConfigurableFormComponent, parentId: string) => void;

export const processRecursive = (
  componentsRegistration: IToolboxComponentGroup[],
  parentId: string,
  component: IConfigurableFormComponent,
  func: ProcessingFunc,
): void => {
  if (!isDefined(component))
    return;
  func(component, parentId);

  if (isNullOrWhiteSpace(component.type))
    return;
  const toolboxComponent = findToolboxComponent(componentsRegistration, (c) => c.type === component.type);
  if (!toolboxComponent) return;
  const containers = getContainerNames(toolboxComponent);

  containers.forEach((cnt) => {
    const containerName = cnt as keyof IConfigurableFormComponent;
    const containerComponents = isDefined(component[containerName])
      ? Array.isArray(component[containerName])
        ? (component[containerName] as IConfigurableFormComponent[])
        : [component[containerName] as IConfigurableFormComponent]
      : undefined;
    if (containerComponents) {
      containerComponents.forEach((child) => {
        func(child, component.id);
        processRecursive(componentsRegistration, parentId, child, func);
      });
    }
  });
};

/**
 * Clone components and generate new ids for them
 *
 * @param componentsRegistration
 * @param components
 * @returns
 */
export const cloneComponents = (
  componentsRegistration: IToolboxComponentGroup[],
  components: IConfigurableFormComponent[],
): IConfigurableFormComponent[] => {
  const result: IConfigurableFormComponent[] = [];

  components.forEach((component) => {
    const clone = { ...component, id: nanoid() };

    result.push(clone);

    const toolboxComponent = getToolboxComponent(componentsRegistration, (c) => c.type === component.type);
    const containers = getContainerNames(toolboxComponent);

    containers.forEach((cnt) => {
      const containerName = cnt as keyof IConfigurableFormComponent;
      const containerComponents = clone[containerName] as IConfigurableFormComponent[] | undefined;
      if (containerComponents) {
        const newChilds = cloneComponents(componentsRegistration, containerComponents);
        (clone as IAnyObject)[containerName] = newChilds;
      }
    });
  });

  return result;
};

export const createComponentModelForDataProperty = (
  components: IToolboxComponentGroup[],
  propertyMetadata: IPropertyMetadata,
  migrator?: (
    componentModel: IConfigurableFormComponent,
    toolboxComponent: IToolboxComponent,
  ) => IConfigurableFormComponent,
): IConfigurableFormComponent | undefined => {
  const { defaultEditor } = propertyMetadata.formatting ?? {};
  let toolboxComponent = !isNullOrWhiteSpace(defaultEditor)
    ? findToolboxComponent(components, (c) => c.type === defaultEditor)
    : undefined;
  toolboxComponent = toolboxComponent ??
    findToolboxComponent(
      components,
      (c) =>
        isDefined(c.dataTypeSupported) &&
        c.dataTypeSupported({
          dataType: propertyMetadata.dataType,
          dataFormat: propertyMetadata.dataFormat ?? undefined,
          entityType: propertyMetadata.entityType,
          entityModule: propertyMetadata.entityModule,
        }),
    );

  if (!toolboxComponent) return undefined;

  // find appropriate toolbox component
  // create instance of the component
  // init default values for the component
  // init component according to the metadata

  const fullName = getFullPath(propertyMetadata);

  let componentModel: IConfigurableFormComponent = {
    id: nanoid(),
    type: toolboxComponent.type,
    propertyName: fullName,
    componentName: fullName,
    labelAlign: 'right',
    // parentId: containerId,
    visible: true,
    isDynamic: false,
  };
  if (toolboxComponent.initModel) componentModel = toolboxComponent.initModel(componentModel);

  if (toolboxComponent.migrator && migrator) componentModel = migrator(componentModel, toolboxComponent);

  if (toolboxComponent.allowInherit !== true)
    componentModel = linkComponentToModelMetadata(toolboxComponent, componentModel, propertyMetadata);

  return componentModel;
};

export interface IMatchData {
  match: string;
  data: unknown;
}

export const pickStyleFromModel = (model: StyleBoxValue | undefined, ...args: unknown[]): CSSProperties => {
  let style = {};

  const propsToCopy = !args.length
    ? STYLE_BOX_CSS_POPERTIES
    : args;

  if (isDefined(model)) {
    propsToCopy.forEach((prop) => {
      const key = prop as keyof StyleBoxValue;
      if (isDefined(model[key])) style = { ...style, [key]: `${model[key]}px` };
    });
  }

  return style;
};

const emptyStyle = {};
type StyleFunction = (data: object, globalState: object) => CSSProperties | undefined;
export const getStyle = (
  style: string | undefined,
  formData: object = {},
  globalState: object = {},
  defaultStyle: object = emptyStyle,
  excludeMargin: boolean = false,
): CSSProperties => {
  if (isNullOrWhiteSpace(style))
    return defaultStyle;

  const evaluator = new Function('data, globalState', style) as StyleFunction;
  const allStyle = evaluator(formData, globalState);

  if (!allStyle || typeof allStyle !== 'object')
    return defaultStyle;
  const { margin, marginTop, marginBottom, marginLeft, marginRight, ...rest } = allStyle;
  return excludeMargin
    ? rest : {
      margin,
      marginTop,
      marginBottom,
      marginLeft,
      marginRight,
      ...rest,
    };
};

export const getLayoutStyle = (model: Pick<IConfigurableFormComponent, "style" | "stylingBox">, args: { [key: string]: unknown }): CSSProperties => {
  const styling = jsonSafeParse<StyleBoxValue>(model.stylingBox);
  const style = pickStyleFromModel(styling);

  try {
    const evaluatedStyle = !isNullOrWhiteSpace(model.style)
      ? executeFunction<object>(model.style, args) ?? {}
      : {};
    return { ...style, ...evaluatedStyle };
  } catch {
    return style;
  }
};

/**
 * Convert list of properties in dot notation to a list of properties for fetching using GraphQL syntax
 *
 * @param properties
 * @returns
 */
export const convertDotNotationPropertiesToGraphQL = (properties: string[]): string => {
  const tree = {};

  const makeProp = (container: IAnyObject, name: string): void => {
    let parts = name.split('.');
    let currentContainer: IAnyObject = container;

    do {
      const part = parts.shift();
      if (!isNullOrWhiteSpace(part)) {
        if (parts.length > 0) {
        // current property is a container
          const existingContainer = currentContainer[part];
          // reuse if already exists, it already contains some properties
          if (typeof existingContainer !== 'object') currentContainer[part] = {};

          currentContainer = currentContainer[part] as IAnyObject;
        } else {
          if (!isDefined(currentContainer[part])) currentContainer[part] = true; // scalar property
        }
      }
    } while (parts.length > 0);
  };

  const expandedProps = [...properties];
  // add id if missing only if there are any other properties
  if (expandedProps.length > 0 && !expandedProps.includes('id')) expandedProps.push('id');

  // build properties tree
  expandedProps.forEach((p) => {
    makeProp(tree, p);
  });

  const preparePropertyName = (name: string): string => {
    return name.startsWith('_') ? name : camelcase(name);
  };

  const getNodes = (container: IAnyObject): string => {
    let result = '';
    for (const node in container) {
      if (container.hasOwnProperty(node)) {
        if (result !== '') result += ' ';
        const nodeValue = (container as IAnyObject)[node] as IAnyObject;
        if (typeof nodeValue === 'object') result += `${preparePropertyName(node)} { ${getNodes(nodeValue)} }`;
        else result += preparePropertyName(node);
      }
    }
    return result;
  };

  // convert tree to a GQL syntax
  return getNodes(tree);
};


export const isFormRawId = (formId: FormIdentifier): formId is FormUid => {
  return isValidConfigurableItemRawId(formId);
};


export const isFormFullName = (formId: FormIdentifier | undefined): formId is FormFullName => {
  return isConfigurableItemFullName(formId);
};

/**
 * Check if a formId is a valid FormFullName (i.e. it is an object with 'module' and 'name' properties that are not empty or whitespace-only strings)
 * @param formId The formId to check
 * @returns True if the formId is a valid FormFullName, false otherwise
 */
export const isValidFormFullName = (formId: FormIdentifier | undefined): formId is FormFullName => {
  return isValidConfigurableItemFullName(formId);
};

export const isValidFormIdentifier = (formId: FormIdentifier | undefined): formId is FormIdentifier => {
  return isValidConfigurableItemIdentifier(formId);
};

export const isSameFormIds = (id1: FormIdentifier, id2: FormIdentifier): boolean => {
  return (isFormRawId(id1) && isFormRawId(id2) && id1 === id2) ||
    (isFormFullName(id1) && isFormFullName(id2) && id1.module?.toLowerCase() === id2.module?.toLowerCase() && id1.name.toLowerCase() === id2.name.toLowerCase());
};

export interface EvaluationContext {
  contextData: IArgumentsEvaluationContext;
  path: string;
  evaluationFilter?: (context: EvaluationContext, data: unknown) => boolean;
};
const evaluateRecursive = (data: unknown, evaluationContext: EvaluationContext): unknown => {
  if (!isDefined(data))
    return data;

  const { path, contextData, evaluationFilter } = evaluationContext;
  if (evaluationFilter && !evaluationFilter(evaluationContext, data))
    return data;

  if (typeof data === 'string') {
    return evaluateString(data, contextData);
  }
  if (Array.isArray(data)) {
    // note: `typeof` returns object for arrays too, we must to check isArray before `typeof`
    return data.map((item) => evaluateRecursive(item, evaluationContext));
  }
  if (typeof data === 'object') {
    const evaluatedObject: IAnyObject = {};
    for (const key in data) {
      if (data.hasOwnProperty(key)) {
        const memberPath = path ? `${path}.${key}` : key;
        evaluatedObject[key] = evaluateRecursive((data as IAnyObject)[key], { ...evaluationContext, path: memberPath });
      }
    }
    return evaluatedObject;
  }
  return data;
};

export const recursiveEvaluator = <TArguments = ActionParametersDictionary>(
  argumentsConfiguration: TArguments,
  evaluationContext: EvaluationContext,
): Promise<TArguments | undefined> => {
  if (!Boolean(argumentsConfiguration)) return Promise.resolve(undefined);

  return new Promise<TArguments>((resolve) => {
    const evaluated = evaluateRecursive(argumentsConfiguration, evaluationContext);
    resolve(evaluated as TArguments);
  });
};

export const genericActionArgumentsEvaluator = <TArguments = ActionParametersDictionary>(
  argumentsConfiguration: TArguments,
  evaluationData: IArgumentsEvaluationContext,
): Promise<TArguments | undefined> => {
  const evaluationContext: EvaluationContext = {
    contextData: evaluationData,
    path: '',
  };

  return recursiveEvaluator(argumentsConfiguration, evaluationContext);
};

/**
 * Converts the given form markup to a flat structure of configurable form components.
 *
 * @param {FormRawMarkup} markup - The form markup to convert.
 * @param {IFormSettings} formSettings - The form settings.
 * @param {IToolboxComponents} designerComponents - The designer components.
 * @return {IFlatComponentsStructure} The flat structure of configurable form components.
 */
export const convertFormMarkupToFlatStructure = (markup: FormRawMarkup, formSettings: IFormSettings | undefined, designerComponents: IToolboxComponents): IFlatComponentsStructure => {
  let components = getComponentsFromMarkup(markup);
  if (formSettings?.isSettingsForm === true)
    components = updateJsSettingsForComponents(designerComponents, components);
  const newFlatComponents = componentsTreeToFlatStructure(designerComponents, components);

  // migrate components to last version
  return upgradeComponents(designerComponents, formSettings ?? undefined, newFlatComponents);
};

/**
 * Properties to skip when filtering actual model properties.
 * These properties are handled by the form component itself or nested components.
 */
const propertiesToSkip = ['id', 'componentName', 'type', 'jsSetting', 'isDynamic', 'components', 'actionConfiguration'];

/**
 * Standard filter for actual model properties.
 * Filters out properties that should not be included in the actual model.
 *
 * @param name - The property name to check
 * @returns true if the property should be included, false otherwise
 */
export const standardActualModelPropertyFilter = (name: string): boolean => {
  return !propertiesToSkip.includes(name);
};

/**
 * Form component actual model property filter.
 * Combines the component's custom filter with the standard filter.
 *
 * @param component - The toolbox component
 * @param name - The property name to check
 * @param value - The property value
 * @returns true if the property should be included, false otherwise
 */
export const formComponentActualModelPropertyFilter = (component: IToolboxComponent | undefined, name: string, value: unknown): boolean => {
  if (isDefined(component) && component.actualModelPropertyFilter) {
    return component.actualModelPropertyFilter(name, value) && standardActualModelPropertyFilter(name);
  }
  return standardActualModelPropertyFilter(name);
};


export const formDtop2PersistedFormProps = (formDto: IFormDto): IPersistedFormProps => {
  return {
    id: formDto.id,
    module: formDto.module,
    name: formDto.name,
    label: formDto.label ?? undefined,
    description: formDto.description ?? undefined,
    markup: formDto.markup ?? undefined,
  };
};
