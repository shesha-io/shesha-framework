import { Form } from 'antd';
import {
  PropsWithChildren,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  useRef,
} from 'react';
import { useDebouncedCallback } from 'use-debounce';
import { RowDataInitializer } from '@/components/reactTable/interfaces';
import { FormProvider, useForm } from '@/providers/index';
import { IFlatComponentsStructure, IFormSettings } from '@/providers/form/models';
import { useResolvedFormLayout } from '@/providers/form/useResolvedFormLayout';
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
} from '../crudContext/actions';
import { CRUD_CONTEXT_INITIAL_STATE, CrudContext, ICrudContext } from '../crudContext/contexts';
import { CrudMode } from '../crudContext/models';
import reducer from '../crudContext/reducer';
import { addDelayedUpdateProperty, useDelayedUpdateOrUndefined } from '../delayedUpdateProvider/index';
import ParentProvider from '../parentProvider/index';
import { filterDataByOutputComponents } from '../form/api';
import { useFormDesignerComponents } from '../form/hooks';
import { removeGhostKeys } from '@/utils/form';
import { ShaFormProvider } from '../form/providers/shaFormProvider';
import { useShaForm } from '../form/store/shaFormInstance';
import { makeErrorWithMessage, throwError } from '@/utils/errors';
import { isDefined } from '@/utils/nullables';

export type DataProcessor<TData extends object = object> = (data: TData) => Promise<TData>;

interface ICrudProviderProps<TValue extends object = object> {
  id?: string | undefined;
  isNewObject: boolean;
  allowEdit: boolean;
  allowDelete: boolean;
  mode?: CrudMode | undefined;
  allowChangeMode: boolean;
  data?: TValue | RowDataInitializer<TValue> | undefined;
  updater?: DataProcessor<TValue> | undefined;
  creater?: DataProcessor<TValue> | undefined;
  deleter?: (() => Promise<void>) | undefined;
  onSave?: DataProcessor<TValue> | undefined;
  autoSave?: boolean | undefined;
  formFlatMarkup: IFlatComponentsStructure;
  formSettings: IFormSettings;
  itemListId?: string | undefined;
}

const CrudProvider = <TValue extends object = object>(props: PropsWithChildren<ICrudProviderProps<TValue>>): ReactNode => {
  const {
    id,
    children,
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
  } = props;

  const [state, dispatch] = useReducer(reducer, {
    ...CRUD_CONTEXT_INITIAL_STATE,
    id,
    isNewObject,
    allowEdit,
    allowDelete,
    mode,
    allowChangeMode,
    autoSave,
    initialValues: typeof data !== 'function' ? data : undefined,
  });

  const { form, setFormData, setFormMode } = useForm<TValue>();
  // Layout the item form leaves unset follows the theme's Form Span settings.
  const formLayout = useResolvedFormLayout(props.formSettings);

  const { getPayload: getDelayedUpdate } = useDelayedUpdateOrUndefined() ?? {};
  const toolboxComponents = useFormDesignerComponents();

  const switchModeInternal = useCallback((mode: CrudMode, allowChangeMode: boolean): void => {
    if (mode === 'read')
      setFormMode('readonly');
    if (mode === 'update' || mode === 'create')
      setFormMode('edit');
    dispatch(switchModeAction({ mode, allowChangeMode }));
  }, [dispatch, setFormMode]);

  const switchMode = useCallback((mode: CrudMode): void => {
    if (state.allowChangeMode)
      switchModeInternal(mode, state.allowChangeMode);
  }, [state.allowChangeMode, switchModeInternal]);

  useEffect(() => {
    dispatch(setAutoSaveAction(autoSave));
  }, [autoSave, dispatch]);

  useEffect(() => {
    const modeToUse = allowChangeMode ? state.mode : mode;

    if (state.allowChangeMode !== allowChangeMode || state.mode !== modeToUse)
      switchModeInternal(modeToUse, allowChangeMode);
  }, [mode, allowChangeMode, state.mode, state.allowChangeMode, switchModeInternal]);

  const setInitialValuesLoading = useCallback((loading: boolean): void => {
    dispatch(setInitialValuesLoadingAction(loading));
  }, [dispatch]);

  const setInitialValues = useCallback((values: object): void => {
    dispatch(setInitialValuesAction(values));
  }, [dispatch]);

  useEffect(() => {
    if (typeof data === 'object') {
      setInitialValues(data);
      setFormData({ values: data, mergeValues: true });
    } else {
      if (typeof data === 'function') {
        setInitialValuesLoading(true);
        const dataResponse = data();

        Promise.resolve(dataResponse).then((response) => {
          setInitialValues(response);
          setFormData({ values: response, mergeValues: true });
        }).catch((error) => {
          console.error('Failed to fetch data', error);
        });
      }
    }
  }, [data, setFormData, setInitialValues, setInitialValuesLoading]);

  //#region Allow Edit/Delete/Create

  useEffect(() => {
    dispatch(setAllowEditAction(allowEdit));
  }, [allowEdit, dispatch]);

  useEffect(() => {
    dispatch(setAllowDeleteAction(allowDelete));
  }, [allowDelete, dispatch]);

  //#endregion

  const resetErrors = (): void => {
    dispatch(resetErrorsAction());
  };

  const performSave = async (processor: DataProcessor<TValue>, updateType: string): Promise<void> => {
    if (!isDefined(form))
      throw new Error('performSave must be used within a ShaFormProvider');

    dispatch(saveStartedAction());

    try {
      const values = await form.validateFields();

      // TODO: call common data preparation code (check configurableFormRenderer)
      const mergedData = { ...state.initialValues, ...values };

      const postData = removeGhostKeys(
        filterDataByOutputComponents<TValue>(
          mergedData,
          props.formFlatMarkup.allComponents,
          toolboxComponents,
        ),
      ) as TValue;
      // send data of stored files
      const delayedUpdate = typeof getDelayedUpdate === 'function' ? getDelayedUpdate() : undefined;
      if (isDefined(delayedUpdate))
        addDelayedUpdateProperty(postData, delayedUpdate);

      const finalData = isDefined(onSave)
        ? await onSave(postData)
        : postData;
      await processor(finalData);

      dispatch(saveSuccessAction());
    } catch (error) {
      dispatch(saveFailedAction(makeErrorWithMessage(error, `${updateType} failed`)));
      throw error;
    }
  };

  const performUpdate = (): Promise<void> => {
    if (!isDefined(updater)) return Promise.reject('CrudProvider: `updater` property is not specified');

    return performSave(updater, 'Update');
  };

  const debouncedUpdate = useDebouncedCallback(
    () => {
      performUpdate().catch((error) => {
        console.error('Failed to update', error);
      });
    },
    // delay in ms
    300,
  );

  const performCreate = (): Promise<void> => {
    if (!isDefined(creater)) return Promise.reject('CrudProvider: `creater` property is not specified');

    return performSave(creater, 'Create');
  };

  const performDelete = async (): Promise<void> => {
    if (!isDefined(deleter)) throw 'CrudProvider: `deleter` property is not specified';

    dispatch(deleteStartedAction());

    try {
      await deleter();
      dispatch(deleteSuccessAction());
    } catch (error) {
      dispatch(deleteFailedAction(makeErrorWithMessage(error, 'Failed to delete row')));
      throw error;
    }
  };

  const reset = async (): Promise<void> => {
    if (!isDefined(form)) throw new Error('reset must be used within a ShaFormProvider');
    await form.resetFields();
    resetErrors();
  };

  const getFormData = (): object => {
    if (!isDefined(form)) throw new Error('reset must be used within a ShaFormProvider');
    return form.getFieldsValue();
  };
  const getInitialData = (): object | undefined => {
    return state.initialValues;
  };

  const autoSaveEnqueued = useRef<boolean>(false);

  const handleFocusIn = useCallback((): void => {
    if (autoSaveEnqueued.current === true) {
      autoSaveEnqueued.current = false;
      // auto save
      debouncedUpdate();
    }
  }, [debouncedUpdate]);

  const onValuesChangeInternal = (_changedValues: Partial<TValue>, values: TValue): void => {
    // recalculate components visibility
    setFormData({ values, mergeValues: true });

    if (!state.autoSave || state.mode !== 'update') return;

    if (!isDefined(form)) throw new Error("form is not defined");
    if (!form.isFieldsTouched()) return;

    autoSaveEnqueued.current = true;
  };

  useEffect(() => {
    document.addEventListener('focusin', handleFocusIn);
    return () => {
      document.removeEventListener('focusin', handleFocusIn);
    };
  }, [handleFocusIn]);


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

  const parentMode = state.mode === "update" ? "editable" : "readOnly";
  const { colon: _colon, layout: _layout, labelCol: _labelCol, wrapperCol: _wrapperCol, ...antdFormSettings } = props.formSettings;

  return (
    <CrudContext.Provider value={contextValue}>
      {/* `labelWrap` stops antd clipping labels: without it `.ant-form-item-label` keeps `overflow: hidden`,
          so a label too long for its card is hidden rather than wrapped. Kept *after* the `formSettings`
          spread deliberately — those settings are form configuration deserialized from the database, so a
          stored blob carrying a `labelWrap` key would otherwise switch clipping back on. */}
      <Form<TValue>
        key={state.mode}
        component={false}
        {... (isDefined(form) ? { form } : {})}
        onValuesChange={onValuesChangeInternal}
        {...antdFormSettings}
        layout={formLayout.layout}
        labelCol={formLayout.labelCol}
        wrapperCol={formLayout.wrapperCol}
        {...(formLayout.labelAlign !== undefined ? { labelAlign: formLayout.labelAlign } : {})}
        {...(formLayout.colon !== undefined ? { colon: formLayout.colon } : {})}
        labelWrap
        initialValues={isDefined(state.initialValues) ? state.initialValues as Record<string, unknown> : {}}
      >
        <ParentProvider
          name={`CrudProvider-${id}`}
          model={{ componentName: 'ListItem', editMode: parentMode, readOnly: state.mode === "read" }}
          formFlatMarkup={props.formFlatMarkup}
          isScope
        >
          {children}
        </ParentProvider>
      </Form>
    </CrudContext.Provider>
  );
};

const DataListCrudProvider = <TValue extends object = object>(props: PropsWithChildren<ICrudProviderProps<TValue>>): ReactNode => {
  const {
    children,
    mode = 'read',
    formSettings,
    formFlatMarkup,
  } = props;
  const [form] = Form.useForm();

  const [shaForm] = useShaForm({
    antdForm: form,
    form: undefined,
    init: (form) => {
      form.initFormByMarkup({
        formFlatMarkup: formFlatMarkup,
        formSettings: formSettings,
      }).catch((error) => {
        console.error('Failed to init form', error);
      });
    },
  });

  // init form data
  useEffect(() => {
    if (shaForm.markupLoadingState.status === 'ready' && shaForm.dataLoadingState.status === 'waiting')
      void shaForm.triggerEvents();
  }, [shaForm, shaForm.markupLoadingState.status, shaForm.dataLoadingState.status]);

  return (
    <ShaFormProvider shaForm={shaForm}>
      <FormProvider
        form={form}
        name=""
        formSettings={formSettings}
        mode={mode === 'read' ? 'readonly' : 'edit'}
        isActionsOwner={false}
        shaForm={shaForm} // TODO: review
      >
        <CrudProvider {...props}>
          {children}
        </CrudProvider>
      </FormProvider>
    </ShaFormProvider>
  );
};

const useDataListCrud = (): ICrudContext => useContext(CrudContext) ?? throwError("useDataListCrud must be used within a DataListCrudProvider");

export { DataListCrudProvider, useDataListCrud };
