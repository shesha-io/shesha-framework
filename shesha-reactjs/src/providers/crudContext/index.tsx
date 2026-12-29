import { Form } from 'antd';
import { PropsWithChildren, useCallback, useContext, useEffect, useReducer, useRef } from 'react';
import * as React from 'react';
import { useDebouncedCallback } from 'use-debounce';
import { RowDataInitializer } from '@/components/reactTable/interfaces';
import { IErrorInfo } from '@/interfaces/errorInfo';
import { FormProvider, ShaForm, useDataTableStoreOrUndefined, useForm } from '@/providers';
import { DEFAULT_FORM_SETTINGS, EMPTY_FLAT_COMPONENTS_STRUCTURE, IFlatComponentsStructure, IFormSettings } from '@/providers/form/models';
import {
  deleteFailedAction,
  deleteStartedAction,
  deleteSuccessAction,
  resetErrorsAction,
  saveFailedAction,
  saveStartedAction,
  saveSuccessAction,
  setAllowDeleteAction,
  setAllowEditAction,
  setAutoSaveAction,
  setInitialValuesAction,
  setInitialValuesLoadingAction,
  switchModeAction,
} from './actions';
import { CRUD_CONTEXT_INITIAL_STATE, CrudContext, ICrudContext } from './contexts';
import { CrudMode } from './models';
import reducer from './reducer';
import { FormWrapper } from './formWrapper';
import ParentProvider from '../parentProvider/index';
import { filterDataByOutputComponents } from '../form/api';
import { useFormDesignerComponents } from '../form/hooks';
import { removeGhostKeys } from '@/utils/form';
import { IDelayedUpdateGroup } from '../delayedUpdateProvider/models';
import { IFormActionsContext } from '../form/contexts';
import { ShaFormProvider, useShaFormInstance } from '../form/providers/shaFormProvider';
import { useShaForm } from '../form/store/shaFormInstance';
import { extractErrorInfo, throwError } from '@/utils/errors';
import { DataTableFullInstance } from '../dataTable/contexts';
import { isDefined } from '@/utils';

type DataProcessor<TData extends object = object> = (data: TData) => Promise<TData>;

interface ICrudProviderProps<TData extends object = object> {
  dataset?: DataTableFullInstance<TData> | undefined;
  index?: number | undefined;
  isNewObject: boolean;
  allowEdit: boolean;
  allowDelete: boolean;
  mode?: CrudMode | undefined;
  allowChangeMode: boolean;
  data: TData | RowDataInitializer<TData>;
  updater?: DataProcessor<TData> | undefined;
  creater?: DataProcessor<TData> | undefined;
  deleter?: (() => Promise<void>) | undefined;
  onSave?: DataProcessor<TData> | undefined;
  autoSave?: boolean | undefined;
  editorComponents?: IFlatComponentsStructure | undefined;
  displayComponents?: IFlatComponentsStructure | undefined;
  formSettings?: IFormSettings | undefined;
}

interface IInternalCrudProviderProps<TData extends object = object> extends ICrudProviderProps<TData> {
  context: ICrudContext;
  onValuesChange: () => void;
  setInitialValues: (values: object) => void;
  setInitialValuesLoading: (loading: boolean) => void;
  delayedUpdate: React.RefObject<IDelayedUpdateGroup[] | undefined> | undefined;
}

const InternalCrudProvider = <TData extends object = object>(props: PropsWithChildren<IInternalCrudProviderProps<TData>>): React.ReactElement => {
  const {
    dataset,
    data,
    children,
    setInitialValuesLoading,
    setInitialValues,
  } = props;

  const { form, setFormData } = useForm();
  const shaForm = useShaFormInstance<TData>();

  const dts = useDataTableStoreOrUndefined<TData>();
  const { setEditableRow } = dataset ?? dts ?? {};


  useEffect(() => {
    if (typeof data === 'function') {
      setInitialValuesLoading(true);
      const dataResponse = data();

      Promise.resolve(dataResponse).then((response) => {
        setInitialValues(response);
        form?.setFieldsValue(response);
      }).catch((error) => {
        console.error('Failed to fetch initial values', error);
        throw error;
      }); ;
    } else {
      setInitialValues(data);

      setFormData({ values: data, mergeValues: true });
    }
  }, [form, setFormData, data, setInitialValuesLoading, setInitialValues]);

  const handleFocus = (): void => {
    setEditableRow?.(shaForm.getPublicFormApi());
  };

  return (
    <div onFocus={handleFocus}>
      <CrudContext.Provider value={props.context}>
        <ParentProvider
          name="InternalCrudProvider"
          model={{ readOnly: props.context.mode === 'read' }}
          formMode={props.context.mode === 'read' ? 'readonly' : 'edit'}
        >
          {children}
        </ParentProvider>
      </CrudContext.Provider>
    </div>
  );
};

const InternalCrudProviderMemo = React.memo(InternalCrudProvider) as typeof InternalCrudProvider;


const CrudProvider = <TData extends object = object>(props: PropsWithChildren<ICrudProviderProps<TData>>): React.ReactElement => {
  const {
    dataset,
    data,
    updater,
    creater,
    deleter,
    isNewObject,
    mode = 'read',
    allowEdit,
    allowDelete,
    onSave,
    allowChangeMode,
    autoSave = false,
    formSettings = DEFAULT_FORM_SETTINGS,
  } = props;
  const [state, dispatch] = useReducer(reducer, {
    ...CRUD_CONTEXT_INITIAL_STATE,
    isNewObject,
    allowEdit,
    allowDelete,
    mode,
    allowChangeMode,
    autoSave,
    initialValues: typeof data !== 'function' ? data : undefined,
  });

  const dts = useDataTableStoreOrUndefined<TData>();
  const { setEditableRow, clearEditableRow, updateEditableRowData } = dataset ?? dts ?? {};

  const toolboxComponents = useFormDesignerComponents();
  const delayedUpdate = useRef<IDelayedUpdateGroup[]>(undefined);

  const formRef = useRef<IFormActionsContext<TData>>(undefined);

  useEffect(() => {
    if (autoSave !== state.autoSave) dispatch(setAutoSaveAction(autoSave));
  }, [autoSave, state.autoSave]);

  const [form] = Form.useForm<TData>();

  const setInitialValuesLoading = useCallback((loading: boolean): void => {
    dispatch(setInitialValuesLoadingAction(loading));
  }, []);

  const setInitialValues = useCallback((values: object): void => {
    dispatch(setInitialValuesAction(values));
  }, []);

  //#region Allow Edit/Delete/Create

  const setAllowEdit = (allowEdit: boolean): void => {
    dispatch(setAllowEditAction(allowEdit));
  };

  useEffect(() => {
    if (state.allowEdit !== allowEdit) setAllowEdit(allowEdit);
  }, [allowEdit, state.allowEdit]);

  const setAllowDelete = (allowDelete: boolean): void => {
    dispatch(setAllowDeleteAction(allowDelete));
  };

  useEffect(() => {
    if (state.allowDelete !== allowDelete) setAllowDelete(allowDelete);
  }, [allowDelete, state.allowDelete]);

  //#endregion

  const resetErrors = (): void => {
    dispatch(resetErrorsAction());
  };

  const getErrorInfo = (error: unknown, message: string): IErrorInfo => {
    const errorInfo = extractErrorInfo(error);
    return {
      message: message,
      ...errorInfo,
    };
  };

  const performSave = (processor: DataProcessor<TData>, updateType: string): Promise<void> => {
    dispatch(saveStartedAction());

    return form
      .validateFields()
      .then((values) => {
        // TODO: call common data preparation code (check configurableFormRenderer)
        const mergedData = { ...state.initialValues, ...values };

        const postData = filterDataByOutputComponents(
          removeGhostKeys(mergedData), // TODO: temporary use ghost keys for file upload components, form colums still not provide components structure
          props.editorComponents?.allComponents ?? {},
          toolboxComponents,
        ) as TData;
        // send data of stored files
        if (Boolean(delayedUpdate)) (postData as Record<string, unknown>)['_delayedUpdate'] = delayedUpdate.current;

        const finalDataPromise = onSave ? Promise.resolve(onSave(postData)) : Promise.resolve(postData);

        return finalDataPromise.then((finalData) => {
          return processor(finalData)
            .then(() => {
              dispatch(saveSuccessAction());
            })
            .catch((error) => {
              dispatch(saveFailedAction(getErrorInfo(error, `${updateType} failed`)));
              throw error;
            });
        });
      })
      .catch((validationErrors) => {
        dispatch(saveFailedAction(getErrorInfo(validationErrors, `${updateType} failed`)));
        throw validationErrors;
      });
  };

  const performUpdate = (): Promise<void> => {
    if (!updater) return Promise.reject('CrudProvider: `updater` property is not specified');

    return performSave(updater, 'Update');
  };

  const debouncedUpdate = useDebouncedCallback(
    performUpdate,
    500, // delay in ms
    { leading: false, trailing: true },
  );

  const performCreate = (): Promise<void> => {
    if (!creater) return Promise.reject('CrudProvider: `creater` property is not specified');

    return performSave(creater, 'Create');
  };

  const performDelete = async (): Promise<void> => {
    if (!deleter) throw 'CrudProvider: `deleter` property is not specified';

    dispatch(deleteStartedAction());

    try {
      await deleter();
      dispatch(deleteSuccessAction());
    } catch (error) {
      dispatch(deleteFailedAction(getErrorInfo(error, 'Failed to delete row')));
      throw error;
    }
  };

  const reset = async (): Promise<void> => {
    await form.resetFields();
    resetErrors();
  };

  const getFormData = (): TData => {
    return form.getFieldsValue();
  };
  const getInitialData = (): TData => {
    return state.initialValues as TData;
  };

  const onValuesChange = useCallback(() => {
    if (!state.autoSave || state.mode !== 'update') return;

    if (!form.isFieldsTouched()) return;

    debouncedUpdate()?.catch((error) => {
      console.error('Failed to auto-save', error);
    });
  }, [state.autoSave, state.mode, form, debouncedUpdate]);

  // Cancel pending auto-save when mode changes or component unmounts
  useEffect(() => {
    return () => {
      // cancel any pending debounced update on cleanup
      debouncedUpdate.cancel();
    };
  }, [state.mode, debouncedUpdate]);

  const flatMarkup = (state.mode === 'read' ? props.displayComponents : props.editorComponents) ?? EMPTY_FLAT_COMPONENTS_STRUCTURE;

  const [shaForm] = useShaForm<TData>({
    antdForm: form,
    form: undefined,
    init: (form) => {
      form.initFormByMarkup({
        formFlatMarkup: flatMarkup,
        formSettings: formSettings,
      }).catch((error) => {
        console.error('Failed to init form', error);
        throw error;
      });
      if (isDefined(updateEditableRowData))
        form.setOnValuesChange((x) => updateEditableRowData(x as TData));
    },
  });

  const publicFormApi = shaForm.getPublicFormApi();

  // Clear the registered editable row on unmount, but only if this form still owns it:
  // another row may have registered its API after this one was focused.
  useEffect(() => () => clearEditableRow?.(publicFormApi), [clearEditableRow, publicFormApi]);

  const switchModeInternal = useCallback((mode: CrudMode, allowChangeMode: boolean): void => {
    dispatch(switchModeAction({ mode, allowChangeMode }));
    if (mode === 'read')
      setEditableRow?.(undefined);
    else
      setEditableRow?.(shaForm.getPublicFormApi());
  }, [setEditableRow, shaForm]);

  const switchMode = (mode: CrudMode): void => {
    if (state.allowChangeMode) switchModeInternal(mode, state.allowChangeMode);
  };

  // track previous prop values so the sync effect below reacts to prop changes only,
  // user-initiated mode switches (state.mode) must not be reverted back to the prop value
  const prevModeProps = useRef({ mode, allowChangeMode });
  useEffect(() => {
    if (prevModeProps.current.mode === mode && prevModeProps.current.allowChangeMode === allowChangeMode)
      return;
    prevModeProps.current = { mode, allowChangeMode };

    // to restore the edit pen when toggling between inLine edit mode(all-at-once/one-by-one)
    const modeToUse = mode === 'read' ? mode : allowChangeMode ? state.mode : mode;

    if (state.allowChangeMode !== allowChangeMode || state.mode !== modeToUse)
      switchModeInternal(modeToUse, allowChangeMode);
  }, [mode, allowChangeMode, state.mode, state.allowChangeMode, switchModeInternal]);

  // init form data
  useEffect(() => {
    if (shaForm.markupLoadingState.status === 'ready' && shaForm.dataLoadingState.status === 'waiting')
      void shaForm.triggerEvents();
  }, [shaForm, shaForm.markupLoadingState.status, shaForm.dataLoadingState.status]);

  const contextValue: ICrudContext = {
    ...state,
    switchMode,
    performUpdate,
    performCreate,
    performDelete,
    reset,
    getFormData,
    getInitialData,
  };

  return (
    <ShaFormProvider shaForm={shaForm}>
      <ShaForm.MarkupProvider markup={flatMarkup}>
        {/* Use ParentProvider to provide correct formApi */}
        <ParentProvider<TData>
          name="CrudProvider"
          formApi={shaForm.getPublicFormApi()}
          formFlatMarkup={flatMarkup}
          model={undefined}
          isScope
        >
          <FormProvider<TData>
            key={state.mode} /* important for re-rendering of the provider after mode change */
            form={form}
            name=""
            formSettings={formSettings}
            mode={state.mode === 'read' ? 'readonly' : 'edit'}
            isActionsOwner={false}
            formRef={formRef}
            shaForm={shaForm}
          >
            <FormWrapper
              form={form}
              initialValues={contextValue.initialValues}
              onValuesChange={onValuesChange}
              formSettings={formSettings}
              delayedUpdate={delayedUpdate}
            >
              <InternalCrudProviderMemo
                {...props}
                context={contextValue}
                delayedUpdate={delayedUpdate}
                onValuesChange={onValuesChange}
                setInitialValues={setInitialValues}
                setInitialValuesLoading={setInitialValuesLoading}
              />
            </FormWrapper>
          </FormProvider>
        </ParentProvider>
      </ShaForm.MarkupProvider>
    </ShaFormProvider>
  );
};

const useCrud = (): ICrudContext => useContext(CrudContext) ?? throwError("useCrud must be used within a CrudProvider");

export { CrudProvider, useCrud };
