import {
  FC,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { App, ColProps } from 'antd';
import {
  componentsFlatStructureToTree,
  componentsTreeToFlatStructure,
  isValidFormIdentifier,
  upgradeComponents,
  useApplicationContextData,
} from '@/providers/form/utils';
import { DEFAULT_FORM_SETTINGS, IFormDto } from '../form/models';
import { GetDataError, useActualContextExecution, useDeepCompareMemo } from '@/hooks';
import { ISubFormProviderProps } from './interfaces';
import { StandardEntityActions } from '@/interfaces/metadata';
import { ISubFormActionsContext, ISubFormStateContext, SUB_FORM_CONTEXT_INITIAL_STATE, SubFormActionsContext, SubFormContext } from './contexts';
import { subFormReducer } from './reducer';
import { BlockingLoaderProvider, ConditionalMetadataProvider, IConfigurableFormComponent, isConfigurableFormComponent, useHttpClient, useMetadataOrUndefined } from '@/providers';
import { useConfigurableActionImplementation } from '@/providers/configurableActionsDispatcher';
import { useConfigurationItemsLoader } from '@/providers/configurationItemsLoader';
import { useDebouncedCallback } from 'use-debounce';
import { useDeepCompareEffect } from '@/hooks/useDeepCompareEffect';
import { useForm } from '@/providers/form';
import { UseFormConfigurationArgs } from '../form/api';
import { useFormDesignerComponents } from '@/providers/form/hooks';
import { useGlobalState } from '@/providers/globalState';
import { useModelApiHelper } from '@/components/configurableForm/useActionEndpoint';
import {
  IPersistedFormPropsWithComponents,
  fetchDataErrorAction,
  fetchDataRequestAction,
  fetchDataSuccessAction,
  setMarkupWithSettingsAction,
} from './actions';
import ParentProvider, { useParentOrUndefined } from '../parentProvider/index';
import { IFormApi } from '../form/formApi';
import { ISetFormDataPayload } from '../form/contexts';
import { deepMergeValues, setValueByPropertyName } from '@/utils/object';
import { AxiosResponse } from 'axios';
import { ConfigurableItemIdentifier, configurableItemIdentifierToString, isConfigurableItemFullName } from '@/interfaces/configurableItems';
import { IErrorInfo } from '@/interfaces/errorInfo';
import { extractAjaxResponse, IAjaxResponse, IAjaxResponseBase } from '@/interfaces/ajaxResponse';
import { getEntityTypeIdentifierQueryParams, getEntityTypeName, isEntityTypeIdEqual, isEntityTypeIdentifier, isValidEntityType } from '../metadataDispatcher/entities/utils';
import { IEntityTypeIdentifier } from '../sheshaApplication/publicApi/entities/models';
import { IEntity, IGenericGetPayload } from '@/interfaces/gql';
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';
import { buildUrl } from '@/utils';
import { getClassNameOrUndefined, getIdOrUndefined } from '@/utils/entity';
import { IGlobalState } from '../globalState/contexts';
import { MessageInstance } from 'antd/es/message/interface';
import { useDataContextManagerActionsOrUndefined } from '../dataContextManager/hooks';
import { throwError } from '@/utils/errors';
import { GetFormDataAction, PostFormDataAction, UpdateFormDataAction } from './configurableActions';
import { ILoaderInstance } from '../blockingLoader/instance';
import { useComponentApi } from '../componentApi/hooks';
import { useComponentApiProvider } from '../componentApi/provider';
import { ComponentApiInstance } from '../componentApi/instance';
import { IComponentApi } from '../componentApi/model';
import { useEffectOnce } from '@/hooks/useEffectOnce';

interface IFormLoadingState {
  isLoading: boolean;
  error: unknown;
}

/**
 * Identity of the form rendered in the `dynamic` selection mode. The form depends on both the entity type
 * and the form type, a change of any of them requires the form to be resolved again
 */
interface IRenderedDynamicForm {
  entityType: string | IEntityTypeIdentifier;
  formType: string | undefined;
}

const getDynamicFormCacheKey = (entityType: string | IEntityTypeIdentifier, formType: string | undefined): string =>
  `${getEntityTypeName(entityType) ?? ""}:${formType ?? ""}`;

/**
 * With no view configured `GetEntityConfigForm` derives a name by convention instead of reporting that nothing is set.
 * Recognising it is the only way to tell that apart from a configured view pointing at a missing form
 */
const isConventionDerivedFormId = (
  entityType: string | IEntityTypeIdentifier,
  formType: string | undefined,
  resolvedFormId: ConfigurableItemIdentifier,
): boolean => {
  if (!isEntityTypeIdentifier(entityType) || !isConfigurableItemFullName(resolvedFormId))
    return false;

  const conventionName = `${entityType.name}-${(formType ?? '').replace(/\s/g, '').toLowerCase()}`;
  return resolvedFormId.name.toLowerCase() === conventionName.toLowerCase();
};

/** In the `dynamic` mode the failure names a form the user never configured here, restate it as something actionable */
const describeDynamicFormLoadingError = (
  error: unknown,
  formSelectionMode: 'name' | 'dynamic' | undefined,
  entityType: string | IEntityTypeIdentifier | undefined,
  formType: string | undefined,
  resolvedFormId: ConfigurableItemIdentifier | undefined,
): unknown => {
  if (formSelectionMode !== 'dynamic' || !isDefined(entityType) || !isDefined(resolvedFormId))
    return error;

  const entityTypeName = getEntityTypeName(entityType) ?? 'unknown entity';
  const formTypeName = isNullOrWhiteSpace(formType) ? 'unknown' : formType;
  const resolvedName = configurableItemIdentifierToString(resolvedFormId);

  return isConventionDerivedFormId(entityType, formType, resolvedFormId)
    ? new Error(`No '${formTypeName}' view is configured for '${entityTypeName}'. Set it on the entity configuration, or create the form '${resolvedName}'.`)
    : new Error(`The '${formTypeName}' view of '${entityTypeName}' points to '${resolvedName}', which could not be loaded.`);
};

const isSameLoadingError = (current: IFormLoadingState['error'], next: Error | null): boolean =>
  current instanceof Error && next instanceof Error ? current.message === next.message : current === next;

const EMPTY_OBJECT = {};

type OnCreatedFunction = (
  value: ISubFormProviderProps['value'],
  globalState: IGlobalState['globalState'],
  responseData: IEntity,
  message: MessageInstance,
  application: ReturnType<typeof useApplicationContextData>) => void;
type OnUpdated = (
  value: ISubFormProviderProps['value'],
  globalState: IGlobalState['globalState'],
  responseData: IEntity,
  message: MessageInstance,
) => void;

interface ISubForWithMetadataProviderProps extends ISubFormProviderProps {
  state: ISubFormStateContext<object>;
  parentFormApi: IFormApi;
  formLoadingState: IFormLoadingState;
  fetchData: (forceFetchData: boolean) => void;
  postData: () => void;
  putData: () => void;
}

const SubFormWithMetadataProvider: FC<PropsWithChildren<ISubForWithMetadataProviderProps>> = (props) => {
  const {
    state,
    parentFormApi,
    onChange,
    children,
    value,
    formId,
    componentName,
    propertyName,
    labelCol,
    wrapperCol,
    defaultValue,
    formLoadingState,
    context,
    postData,
    putData,
    fetchData,
  } = props;

  const metadata = useMetadataOrUndefined();

  const ctxManager = useDataContextManagerActionsOrUndefined();
  const contextId = !isNullOrWhiteSpace(context) ? (ctxManager?.getDataContext(context)?.uid ?? context) : undefined;

  // Scoped component API for this subform. Created here (above ParentProvider) so the
  // subformApi can expose `components` to migrated scripts, and injected into the
  // scope's ComponentApiProvider so child components register into it.
  const parentComponentApi = useComponentApiProvider();
  const [, setComponentApiUpdate] = useState({});
  const [scopedComponentApi] = useState<IComponentApi>(() => new ComponentApiInstance(
    `subform_${props.id}`,
    parentComponentApi,
    () => setComponentApiUpdate({}),
  ));
  useEffectOnce(() => () => scopedComponentApi.dispose());

  const getChildComponents = (componentId: string): IConfigurableFormComponent[] => {
    const childIds = state.componentRelations[componentId];

    if (!childIds) return [];
    const components: IConfigurableFormComponent[] = [];
    childIds.forEach((childId) => {
      if (isConfigurableFormComponent(state.allComponents[childId]))
        components.push(state.allComponents[childId]);
    });
    return components;
  };


  const getColSpan = (span: number | ColProps | undefined): ColProps | undefined => {
    if (!isDefined(span)) return undefined;
    return typeof span === 'number' ? { span } : span;
  };

  const getSubFormData = (): object => {
    const data = parentFormApi.getFormData?.();
    return !isNullOrWhiteSpace(props.propertyName) && isDefined(data)
      ? (data as Record<string, unknown>)[props.propertyName.split('.').at(-1) ?? ""] as object
      : data ?? {};
  };

  const subFormApi: IFormApi = {
    addDelayedUpdateData: (data: object) => {
      return parentFormApi.addDelayedUpdateData(data);
    },
    setFieldValue: (name, value) => {
      onChange?.(deepMergeValues(getSubFormData(), setValueByPropertyName({}, name, value)));
    },
    setFieldsValue: (values) => {
      onChange?.(deepMergeValues(getSubFormData(), values));
    },
    clearFieldsValue: () => {
      onChange?.({});
    },
    submit: function (): void {
      parentFormApi.submit();
    },
    setFormData: function (payload: ISetFormDataPayload): void {
      if (payload.mergeValues) {
        onChange?.(deepMergeValues(value ?? {}, payload.values));
      } else {
        onChange?.(payload.values);
      }
    },
    getFormData: function (): object {
      return getSubFormData();
    },
    setValidationErrors: function (payload: string | IErrorInfo | IAjaxResponseBase | AxiosResponse<IAjaxResponseBase> | Error): void {
      parentFormApi.setValidationErrors(payload);
    },
    showLoader: function (message?: string, isBlocking?: boolean): ILoaderInstance {
      return parentFormApi.showLoader(message, isBlocking);
    },
    hideLoaders: function (): void {
      parentFormApi.hideLoaders();
    },
    formSettings: state.formSettings,
    modelType: state.formSettings?.modelType,
    shaForm: parentFormApi.shaForm,
    formInstance: parentFormApi.formInstance,
    formMode: parentFormApi.mode,
    data: isDefined(parentFormApi.data) && !isNullOrWhiteSpace(props.propertyName)
      ? (parentFormApi.data as Record<string, unknown>)[props.propertyName.split('.').at(-1) ?? ""] as object
      : {},
    defaultApiEndpoints: parentFormApi.defaultApiEndpoints,
    context: {},
    get components() {
      return scopedComponentApi.components;
    },
    clear: function (): void {
      onChange?.({}); // ToDo: AS - need to review
    },
    settings: state.formSettings,
    mode: parentFormApi.mode,
    state: {},
  };

  const flatMarkup = useMemo(() => ({
    allComponents: state.allComponents,
    componentRelations: state.componentRelations,
    parents: state.parents,
  }), [state.allComponents, state.componentRelations, state.parents]);

  return (
    <SubFormContext.Provider
      value={{
        ...state,
        initialValues: value,
        errors: {
          ...state.errors,
          getForm: formLoadingState.error,
        },
        loading: {
          ...state.loading,
          getForm: formLoadingState.isLoading,
        },
        components: state.components,
        formSettings: {
          ...(state.formSettings ?? DEFAULT_FORM_SETTINGS),
          // Spans left unset here follow the theme's Form Span settings (resolved by the SubForm component).
          labelCol: getColSpan(labelCol) ?? getColSpan(state.formSettings?.labelCol),
          wrapperCol: getColSpan(wrapperCol) ?? getColSpan(state.formSettings?.wrapperCol), // Override with the incoming one
        },
        propertyName,
        value: value || defaultValue,
        context: contextId,
        modelMetadata: metadata?.metadata ?? undefined,
      }}
    >
      <SubFormActionsContext.Provider
        value={{
          getData: () => fetchData(false),
          postData,
          putData,
          getChildComponents,
        }}
      >
        <ParentProvider
          model={props}
          context={contextId}
          isScope
          name={`SubForm ${!isNullOrWhiteSpace(componentName) ? componentName : configurableItemIdentifierToString(formId ?? "")}`}
          formApi={subFormApi}
          formFlatMarkup={flatMarkup}
          componentApi={scopedComponentApi}
        >
          {children}
        </ParentProvider>
      </SubFormActionsContext.Provider>
    </SubFormContext.Provider>
  );
};

const SubFormProvider: FC<PropsWithChildren<ISubFormProviderProps>> = (props) => {
  const {
    formSelectionMode,
    formType,
    children,
    value,
    formId,
    onCreated,
    onUpdated,
    id,
    componentName,
    dataSource,
    markup,
    properties,
    queryParams,
    onChange,
    entityType,
  } = props;

  const parent = useParentOrUndefined();
  const httpClient = useHttpClient();

  const [state, dispatch] = useReducer(subFormReducer, SUB_FORM_CONTEXT_INITIAL_STATE);
  const { message, notification } = App.useApp();

  const form = useForm();
  const { globalState } = useGlobalState();
  const appContextData = useApplicationContextData();
  // the dynamic mode resolves its own form, starting with the name-mode `formId` would fetch it before the mode effect clears it
  const [formConfig, setFormConfig] = useState<UseFormConfigurationArgs>({
    formId: formSelectionMode === 'dynamic' ? undefined : formId,
    lazy: true,
  });

  const designerComponents = useFormDesignerComponents();

  const actualQueryParams = useActualContextExecution(queryParams, undefined, EMPTY_OBJECT);
  const actualGetUrl = useActualContextExecution(props.getUrl, undefined, "");
  const actualPostUrl = useActualContextExecution(props.postUrl, undefined, "");
  const actualPutUrl = useActualContextExecution<string>(props.putUrl, undefined, "");

  var parentFormApi = parent?.formApi ?? form.shaForm.getPublicFormApi();

  const onChangeInternal = <TValue extends object = object>(newValue: TValue | null): void => {
    if (onChange)
      onChange(newValue);
    else
      // onChange is empty only if propertyName is not set and need to set value directly to the form data
      parentFormApi.setFieldsValue(newValue ?? {});
  };

  const onClearInternal = (): void => {
    if (onChange)
      onChange({});
    else
      parentFormApi.clear();
  };

  const classNameFromValue = getClassNameOrUndefined(value);
  // the designer rebuilds the component model on every render, an unstable identity here re-fires everything below
  const internalEntityType = useDeepCompareMemo(
    () => props.apiMode === 'entityName' ? entityType : classNameFromValue,
    [props.apiMode, entityType, classNameFromValue],
  );
  // `apiMode` decides where the data comes from and only exists for the `api` data source. With the `form`
  // data source the dynamic mode resolves from the configured/linked entity type, falling back to the type
  // of the bound value. Scoped to the form resolution only, data fetching keeps using `internalEntityType`
  const dynamicFormEntityType = useDeepCompareMemo(
    () => dataSource === 'form' ? (entityType ?? classNameFromValue) : internalEntityType,
    [dataSource, entityType, classNameFromValue, internalEntityType],
  );
  const prevRenderedEntityTypeForm = useRef<IRenderedDynamicForm | null>(null);

  // the "no entity type" branch below dispatches new state on every call, without this guard it loops.
  // the api mode decides what that branch reports, so a change of it must let the branch run again
  const clearedForMissingEntityType = useRef(false);
  const clearedForApiMode = useRef<ISubFormProviderProps['apiMode']>(undefined);

  // requests of the dynamic form resolution and of the form markup are cancelled by incrementing these counters,
  // a response of the outdated request must not overwrite the state of the actual one
  const formResolutionRequestId = useRef(0);
  const markupRequestId = useRef(0);

  // the resolved form is only recorded once the request returns, this stops a re-run starting a duplicate
  const resolutionInFlightKey = useRef<string | null>(null);

  const [resolutionToken, setResolutionToken] = useState(0);

  const urlHelper = useModelApiHelper();
  const getReadUrl = (): Promise<string> => {
    if (dataSource !== 'api') return Promise.reject('`getUrl` is available only when `dataSource` = `api`');

    return !isNullOrWhiteSpace(actualGetUrl)
      ? Promise.resolve(actualGetUrl) // if getUrl is specified - evaluate value using JS
      : isValidEntityType(internalEntityType)
        ? urlHelper // if entityType is specified - get default url for the entity
          .getDefaultActionUrl({ modelType: internalEntityType, actionName: StandardEntityActions.read })
          .then((endpoint) => endpoint ? endpoint.url : "")
        : Promise.resolve(''); // return empty string
  };

  const [formLoadingState, setFormLoadingState] = useState<IFormLoadingState>({ isLoading: false, error: null });

  const { getFormAsync: getForm } = useConfigurationItemsLoader();

  const { getEntityFormIdAsync } = useConfigurationItemsLoader();

  const entityTypeFormCache = useRef<Record<string, IFormDto>>({});

  useEffect(() => {
    if (formSelectionMode === 'dynamic')
      return;
    if (formConfig.formId !== formId)
      setFormConfig({ formId, lazy: true });
  }, [formId, formConfig.formId, formSelectionMode]);

  useEffect(() => {
    // A selection-mode change invalidates the previously resolved form. Reset all derived state
    // (render guard, per-entity-type cache and the resolved formConfig) so the mode-specific
    // effects re-resolve from scratch instead of racing on values left over from the other mode.
    // Without this the subform gets stuck on the previous form - or blanks out - after switching
    // between 'name' and 'dynamic' (#5087).
    prevRenderedEntityTypeForm.current = null;
    entityTypeFormCache.current = {};
    clearedForMissingEntityType.current = false;
    formResolutionRequestId.current++;
    resolutionInFlightKey.current = null;
    markupRequestId.current++;
    setFormConfig({ formId: formSelectionMode === 'dynamic' ? undefined : formId, lazy: true });
    // only react to mode changes here; formId changes are handled by the sync effect above
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formSelectionMode]);

  const setMarkup = useCallback((payload: IPersistedFormPropsWithComponents): void => {
    const flatStructure = componentsTreeToFlatStructure(designerComponents, payload.components);
    const upgradedFlatStructure = upgradeComponents(designerComponents, payload.formSettings, flatStructure);
    const tree = componentsFlatStructureToTree(designerComponents, upgradedFlatStructure);

    dispatch(
      setMarkupWithSettingsAction({
        ...payload,
        components: tree,
        ...upgradedFlatStructure,
      }),
    );
  }, [designerComponents]);

  const setLoadingError = useCallback((error: Error | null): void => {
    setFormLoadingState((prev) => !prev.isLoading && isSameLoadingError(prev.error, error) ? prev : { isLoading: false, error });
  }, []);

  // drops the form resolved for the previous entity/form type, it must not stay rendered when the current one fails to resolve
  const clearResolvedForm = useCallback((): void => {
    markupRequestId.current++;
    setFormConfig((prev) => isDefined(prev.formId) ? { formId: undefined, lazy: true } : prev);
  }, []);

  // show form based on the entity type
  useEffect(() => {
    if (formSelectionMode === 'dynamic') {
      if (isValidEntityType(dynamicFormEntityType)) {
        clearedForMissingEntityType.current = false;
        const renderedForm = prevRenderedEntityTypeForm.current;
        const isAlreadyRendered = isDefined(renderedForm) &&
          isEntityTypeIdEqual(dynamicFormEntityType, renderedForm.entityType) &&
          renderedForm.formType === formType;

        if (!isAlreadyRendered) {
          const currentForm: IRenderedDynamicForm = { entityType: dynamicFormEntityType, formType };
          const cachedFormDto = entityTypeFormCache.current[getDynamicFormCacheKey(dynamicFormEntityType, formType)];
          if (cachedFormDto) {
            // the markup of the previously resolved form is not needed anymore, a pending request
            // would overwrite what is rendered here
            markupRequestId.current++;
            setMarkup({
              hasFetchedConfig: true,
              id: cachedFormDto.id,
              module: cachedFormDto.module,
              name: cachedFormDto.name,
              components: cachedFormDto.markup ?? [],
              formSettings: cachedFormDto.settings ?? DEFAULT_FORM_SETTINGS,
              description: cachedFormDto.description ?? undefined,
            });
            setFormLoadingState({ isLoading: false, error: null });
            prevRenderedEntityTypeForm.current = currentForm;
          } else if (isNullOrWhiteSpace(formType)) {
            // note: throwing here unmounts the whole sub-form and the user has no way to select the form type.
            // this branch keeps no rendered identity, so it re-runs until the form type is set and must stay idempotent
            clearResolvedForm();
            setLoadingError(new Error("'Form Type' is required when 'Form Selection Mode' = 'Dynamic'"));
          } else if (resolutionInFlightKey.current !== getDynamicFormCacheKey(dynamicFormEntityType, formType)) {
            // the counters must only advance when a request actually starts - bumping them on a pass that
            // resolves nothing discards the response already in flight, and nothing replaces it
            const requestId = ++formResolutionRequestId.current;
            markupRequestId.current++;
            const inFlightKey = getDynamicFormCacheKey(dynamicFormEntityType, formType);
            resolutionInFlightKey.current = inFlightKey;
            setFormLoadingState({ isLoading: true, error: null });
            getEntityFormIdAsync(dynamicFormEntityType, formType)
              .finally(() => {
                // an invalidated request no longer owns the key, the replacement request that took it must keep it
                if (formResolutionRequestId.current === requestId && resolutionInFlightKey.current === inFlightKey)
                  resolutionInFlightKey.current = null;
              })
              .then((formid) => {
                if (formResolutionRequestId.current !== requestId)
                  return;
                setFormLoadingState({ isLoading: false, error: null });
                setFormConfig({ formId: { name: formid.name, module: formid.module ?? null }, lazy: true });
                prevRenderedEntityTypeForm.current = currentForm;
                // the markup fetch is keyed on the form id alone, a re-resolution can land on the same one
                setResolutionToken((prev) => prev + 1);
              })
              .catch((error) => {
                if (formResolutionRequestId.current !== requestId)
                  return;
                // the sub-form stays empty if the form can't be resolved, show the reason instead of failing silently.
                // the identity is stored anyway, otherwise the failed request is repeated on every re-render
                clearResolvedForm();
                prevRenderedEntityTypeForm.current = currentForm;
                setFormLoadingState({ isLoading: false, error });
              });
          }
        }
      } else if (!clearedForMissingEntityType.current || clearedForApiMode.current !== props.apiMode) {
        // there is nothing to render without an entity type, a pending resolution must not bring the previous form back
        clearedForMissingEntityType.current = true;
        clearedForApiMode.current = props.apiMode;
        formResolutionRequestId.current++;
        // the discarded request keeps the key otherwise, and the same entity type coming back resolves nothing
        resolutionInFlightKey.current = null;
        clearResolvedForm();
        // note : in the api `entityName` mode the entity type is part of the configuration, so its absence is the
        // reason nothing renders and must be stated. In the other modes it comes from the value and isn't known yet
        setLoadingError(dataSource === 'api' && props.apiMode === 'entityName'
          ? new Error("'Entity Type' is required when 'Form Selection Mode' = 'Dynamic'. Bind the sub form to an entity reference property, or set the entity type explicitly.")
          : null);
        setMarkup({
          hasFetchedConfig: false,
          id: undefined,
          module: undefined,
          name: undefined,
          components: [],
          formSettings: DEFAULT_FORM_SETTINGS,
          description: undefined,
        });
        prevRenderedEntityTypeForm.current = null;
      }
    }
  }, [clearResolvedForm, dataSource, formSelectionMode, formType, getEntityFormIdAsync, dynamicFormEntityType, props.apiMode, setLoadingError, setMarkup, value]);

  /**
   * Get final query params taking into account all settings
   */
  const getFinalQueryParams = (): IGenericGetPayload | undefined => {
    if (form.formMode === 'designer' || dataSource !== 'api')
      return undefined;

    const localQueryParams = typeof actualQueryParams === 'object'
      ? actualQueryParams
      : {};

    const id = getIdOrUndefined(actualQueryParams) ?? getIdOrUndefined(value) ?? "";

    const params: IGenericGetPayload = {
      ...(isValidEntityType(internalEntityType) ? getEntityTypeIdentifierQueryParams(internalEntityType) : {}),
      properties: Boolean(properties)
        ? ['id', ...Array.from(new Set(Array.isArray(properties) ? properties : [properties]))].join(' ')
        : "",
      ...localQueryParams,
      id: id,
    };

    return params;
  };

  const finalQueryParams = useDeepCompareMemo(() => {
    const result = getFinalQueryParams();
    return result;
  }, [actualQueryParams, properties, internalEntityType, getIdOrUndefined(value)]); // refetch data if papameters or id changed

  // abort controller, is used to cancel out of date data requests
  const dataRequestAbortController = useRef<AbortController | null>(null);

  const fetchData = (forceFetchData: boolean = false): void => {
    if (dataSource !== 'api') {
      return;
    }

    const id = finalQueryParams?.id;

    // Skip loadng if entity with this Id is already fetched
    if (!forceFetchData && id === state.fetchedEntityId) {
      return;
    }

    // clear sub-form values and skip loading if the Id is empty
    if (isNullOrWhiteSpace(id)) {
      onClearInternal();
      dispatch(fetchDataSuccessAction({ entityId: "" }));
      return;
    }

    if (dataRequestAbortController.current) dataRequestAbortController.current.abort('out of date');

    // Skip loading if we work with entity and the `id` is not specified
    if (isValidEntityType(internalEntityType) && isNullOrWhiteSpace(finalQueryParams?.id)) {
      return;
    }

    // NOTE: getUrl may be null and a real URL according to the entity type or other params
    // if (!getUrl) return;

    const abortController = new AbortController();
    dataRequestAbortController.current = abortController;

    dispatch(fetchDataRequestAction());
    getReadUrl().then((getUrl) => {
      if (isNullOrWhiteSpace(getUrl)) {
        dispatch(fetchDataSuccessAction({ entityId: "" }));
        return;
      }

      const url = buildUrl(getUrl, finalQueryParams);
      httpClient.get<IAjaxResponse<IEntity>>(url, { signal: abortController.signal })
        .then((response) => {
          if (abortController.signal.aborted) return;

          dataRequestAbortController.current = null;

          const dataResponse = extractAjaxResponse(response.data);

          const classNameFromValue = getClassNameOrUndefined(value);
          const classNameFromResponse = getClassNameOrUndefined(dataResponse);

          // note: the shorthand `{ ...dataResponse, classNameFromValue }` used to add a `classNameFromValue`
          // property to the entity, it was submitted back to the server and rejected as an unknown property
          const newValue = classNameFromValue !== undefined && classNameFromResponse === undefined
            ? { ...dataResponse, _className: classNameFromValue }
            : dataResponse;
          onChangeInternal(newValue);
          dispatch(fetchDataSuccessAction({ entityId: newValue.id }));
        })
        .catch((e) => {
          onClearInternal();
          dispatch(fetchDataErrorAction({ error: e as GetDataError<unknown> })); // TODO: handle error type and extract if required
        });
    })
      .catch((e) => {
        onClearInternal();
        dispatch(fetchDataErrorAction({ error: e as GetDataError<unknown> })); // TODO: handle error type and extract if required
      });
  };

  const debouncedFetchData = useDebouncedCallback((forceFetchData: boolean) => {
    fetchData(forceFetchData);
  }, 300);

  // fetch data on first rendering and on change of some properties
  useDeepCompareEffect(() => {
    if (dataSource === 'api') fetchData();
  }, [dataSource, finalQueryParams, internalEntityType]); // TODO: memoize final getUrl and add as a dependency

  const postData = useDebouncedCallback(() => {
    if (isNullOrWhiteSpace(actualPostUrl)) {
      notification.error({
        placement: 'top',
        message: 'postUrl missing',
        description: 'Please make sure you have specified the POST URL',
      });
    } else {
      httpClient.post<IAjaxResponse<IEntity>>(actualPostUrl, value)
        .then((response) => {
          const result = extractAjaxResponse(response.data);
          onChangeInternal(result);
          if (!isNullOrWhiteSpace(onCreated)) {
            const evaluateOnCreated = (): void => {
              const func = new Function('data, globalState, submittedValue, message, application', onCreated) as OnCreatedFunction;
              func(value, globalState, result, message, appContextData);
            };

            evaluateOnCreated();
          }
        })
        .catch((error) => {
          console.error('Failed to create entity', error);
        });
    }
  }, 300);

  const putData = useDebouncedCallback(() => {
    if (!actualPutUrl) {
      notification.error({
        placement: 'top',
        message: 'putUrl missing',
        description: 'Please make sure you have specified the PUT URL',
      });
    } else {
      httpClient.put<IAjaxResponse<IEntity>>(actualPutUrl, value)
        .then((response) => {
          const result = extractAjaxResponse(response.data);
          onChangeInternal(result);
          if (!isNullOrWhiteSpace(onUpdated)) {
            const evaluateOnUpdated = (): void => {
              const func = new Function('data, globalState, response, message', onUpdated) as OnUpdated;
              func(value, globalState, result, message);
            };

            evaluateOnUpdated();
          }
        })
        .catch((error) => {
          console.error('Failed to update entity', error);
        });
    }
  }, 300);
  //#endregion

  //#region Fetch Form
  useDeepCompareEffect(() => {
    if (isValidFormIdentifier(formConfig.formId) && !markup) {
      const requestId = ++markupRequestId.current;
      setFormLoadingState({ isLoading: true, error: null });

      getForm({ formId: formConfig.formId, skipCache: false })
        .then((response) => {
          if (markupRequestId.current !== requestId)
            return;
          setFormLoadingState({ isLoading: false, error: null });

          if (isValidEntityType(dynamicFormEntityType) && formSelectionMode === 'dynamic') {
            const cacheKey = getDynamicFormCacheKey(dynamicFormEntityType, formType);
            if (!entityTypeFormCache.current[cacheKey])
              entityTypeFormCache.current[cacheKey] = response;
          }

          setMarkup({
            hasFetchedConfig: true,
            id: response.id,
            module: response.module,
            name: response.name,
            components: response.markup ?? [],
            formSettings: response.settings ?? DEFAULT_FORM_SETTINGS,
            description: response.description ?? undefined,
          });
        })
        .catch((e) => {
          if (markupRequestId.current !== requestId)
            return;
          // the form that failed to load replaces whatever was rendered before, keeping the previous one
          // shows a form that does not belong to the current selection
          setMarkup({ components: [], formSettings: DEFAULT_FORM_SETTINGS, hasFetchedConfig: false });
          setFormLoadingState({ isLoading: false, error: describeDynamicFormLoadingError(e, formSelectionMode, dynamicFormEntityType, formType, formConfig.formId) });
        });
    }

    if (!isValidFormIdentifier(formConfig.formId)) {
      // there is nothing left to fetch, a spinner left over from a cancelled request would never stop
      setFormLoadingState((prev) => prev.isLoading ? { isLoading: false, error: prev.error } : prev);

      if (markup)
        setMarkup({ ...markup, hasFetchedConfig: false });
      else
        setMarkup({ components: [], formSettings: DEFAULT_FORM_SETTINGS, hasFetchedConfig: false });
    }
  }, [formConfig.formId, markup, resolutionToken]);
  //#endregion

  const actionDependencies = [id];
  const actionsOwnerName = componentName ?? `subForm-${id}`;
  const actionsOwnerUid = id;
  useConfigurableActionImplementation(actionsOwnerUid, GetFormDataAction, {
    owner: actionsOwnerName,
    executer: () => {
      debouncedFetchData(true); // TODO: return real promise
      return Promise.resolve();
    },
  },
  actionDependencies);

  useConfigurableActionImplementation(actionsOwnerUid, PostFormDataAction, {
    owner: actionsOwnerName,
    executer: () => {
      postData(); // TODO: return real promise
      return Promise.resolve();
    },

  }, actionDependencies);

  useConfigurableActionImplementation(actionsOwnerUid, UpdateFormDataAction, {
    owner: actionsOwnerName,
    executer: () => {
      putData(); // TODO: return real promise
      return Promise.resolve();
    },
  },
  actionDependencies);

  // register subform api

  useComponentApi({
    model: { ...props, type: 'subForm' },
    typeName: 'SubFormApi',
    api: { getSubFormData: () => debouncedFetchData(true), postSubFormData: () => postData(), putSubFormData: () => putData() },
    level: 3,
  }, [debouncedFetchData, postData, putData]);

  //#endregion

  return (
    <BlockingLoaderProvider level="component">
      <ConditionalMetadataProvider modelType={state.formSettings?.modelType}>
        <SubFormWithMetadataProvider
          {...props}
          onChange={onChangeInternal}
          state={state}
          parentFormApi={parentFormApi}
          fetchData={debouncedFetchData}
          postData={postData}
          putData={putData}
          formLoadingState={formLoadingState}
        >
          {children}
        </SubFormWithMetadataProvider>
      </ConditionalMetadataProvider>
    </BlockingLoaderProvider>
  );
};

function useSubFormState(require: boolean): ISubFormStateContext | undefined {
  const context = useContext(SubFormContext);

  if (context === undefined && require) {
    throw new Error('useSubFormState must be used within a SubFormProvider');
  }

  return context;
}

function useSubFormActions(require: boolean): ISubFormActionsContext | undefined {
  const context = useContext(SubFormActionsContext);

  if (context === undefined && require) {
    throw new Error('useSubFormActions must be used within a SubFormProvider');
  }

  return context;
}

const useSubFormOrUndefined = (): (ISubFormStateContext & ISubFormActionsContext) | undefined => {
  const actionsContext = useSubFormActions(false);
  const stateContext = useSubFormState(false);

  return actionsContext !== undefined && stateContext !== undefined
    ? { ...actionsContext, ...stateContext }
    : undefined;
};

const useSubForm = (): ISubFormStateContext & ISubFormActionsContext => useSubFormOrUndefined() ?? throwError("useSubForm must be used within a SubFormProvider");

export { SubFormProvider, useSubFormOrUndefined, useSubForm, useSubFormActions, useSubFormState };
