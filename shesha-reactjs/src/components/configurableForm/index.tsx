import classNames from 'classnames';
import ConfigurableComponent from '../appConfigurator/configurableComponent';
import EditViewMsg from '../appConfigurator/editViewMsg';
import { RefObject, ReactElement, useEffect, useLayoutEffect, useState } from 'react';
import { IConfigurableFormProps, SheshaFormProps } from './models';
import { Form, FormInstance } from 'antd';
import { BlockingLoaderProvider, useAppConfigurator, useShaRoutingOrUndefined, useSheshaApplication } from '@/providers';
import { useFormDesignerUrl } from '@/providers/form/hooks';
import { FormWithFlatMarkup } from './formWithFlatMarkup';
import { IShaFormDataSource, useShaForm } from '@/providers/form/store/shaFormInstance';
import { MarkupLoadingError } from './markupLoadingError';
import { configurableItemIdentifierToString } from '@/interfaces';
import { ShaFormProvider } from '@/providers/form/providers/shaFormProvider';
import { IShaFormInstance } from '@/providers/form/store/interfaces';
import ParentProvider from '@/providers/parentProvider';
import { ShaSpin } from '..';
import { DataLoadingError } from './dataLoadingError';
import { IFormActionsContext } from '@/providers/form/contexts';
import { isDefined, isNotNullOrWhiteSpace } from '@/utils/nullables';

export type ConfigurableFormProps<Values extends object = object> = Omit<IConfigurableFormProps<Values>, 'form' | 'formRef' | 'shaForm'> & {
  form?: FormInstance<Values>;
  formComponent?: false | string | undefined;
  formRef?: RefObject<IFormActionsContext<Values> | undefined> | undefined;
  // TODO: merge with formRef
  shaFormRef?: RefObject<IShaFormInstance<Values> | undefined> | undefined;
  isSettingsForm?: boolean | undefined;
  externalShaForm?: IShaFormInstance<Values> | undefined;
  dataSource?: IShaFormDataSource<Values>;
} & SheshaFormProps;

const ConfigurableFormInner = <Values extends object = object>(props: ConfigurableFormProps<Values>): ReactElement => {
  const {
    formId,
    markup,
    cacheKey,
    isSettingsForm = false,
    onFinish,
    parentFormValues,
    onSubmitted,
    onValuesChange,
    onMarkupLoaded,
    formArguments,
    markupLoadingError,
    showFormInfoOverlay = true,
    showDataLoadingIndicator = true,
    showMarkupLoadingIndicator = true,
    shaFormRef,
    mode = 'readonly',
    actions,
    sections,
    isActionsOwner,
    externalShaForm,
    dataSource,
    formComponent,
  } = props;

  // memoize initial values once to avoid unnecessary form initialization
  const [initialValues] = useState(props.initialValues);

  const { switchApplicationMode } = useAppConfigurator();
  const app = useSheshaApplication();

  const [form] = Form.useForm(props.form);
  const [shaForm] = useShaForm<Values>({
    // form: undefined,
    form: externalShaForm,
    antdForm: form,
    init: (instance) => {
      instance.setFormMode(props.mode);
      instance.setParentFormValues(parentFormValues);
    },
    dataSource,
  });
  shaForm.setOnMarkupLoaded(onMarkupLoaded);

  useLayoutEffect(() => {
    if (isDefined(shaFormRef))
      shaFormRef.current = shaForm;
  }, [shaForm, shaFormRef]);

  //#region shaForm sync
  useEffect(() => {
    shaForm.setLogEnabled(Boolean(props.logEnabled));
  }, [shaForm, props.logEnabled]);

  // init form
  useEffect(() => {
    if (isDefined(formId)) {
      void shaForm.initFormByFormId({
        formId: formId,
        formArguments: formArguments,
        initialValues: initialValues,
        isSettingsForm: isSettingsForm,
      });
    } else
      if (isDefined(markup)) {
        void shaForm.initFormByRawMarkup({
          rawMarkup: markup,
          formArguments: formArguments,
          initialValues: initialValues,
          cacheKey: cacheKey,
          isSettingsForm: isSettingsForm,
        });
      }
  }, [shaForm, markup, formArguments, initialValues, isSettingsForm, cacheKey, formId]);

  // init form data
  useEffect(() => {
    if (shaForm.markupLoadingState.status === 'ready' && shaForm.dataLoadingState.status === 'ready') {
      void shaForm.triggerAfterDataLoad();
    }
  }, [shaForm, shaForm.markupLoadingState.status, shaForm.dataLoadingState.status, formId, markup]);

  useEffect(() => {
    shaForm.setFormMode(mode);
  }, [shaForm, mode]);

  useEffect(() => {
    shaForm.setSubmitHandler(onFinish);
  }, [shaForm, onFinish]);

  useEffect(() => {
    shaForm.setOnValuesChange(onValuesChange);
  }, [shaForm, onValuesChange]);


  useEffect(() => {
    shaForm.setAfterSubmitHandler(onSubmitted);
  }, [shaForm, onSubmitted]);
  //#endregion shaForm sync

  const canConfigure = isNotNullOrWhiteSpace(app.routes.configurationStudio) && Boolean(formId);
  const { router } = useShaRoutingOrUndefined() ?? {};

  const formDesignerUrl = useFormDesignerUrl(formId);

  const openInDesigner = (): void => {
    if (formDesignerUrl && isDefined(router)) {
      router.push(formDesignerUrl);
      switchApplicationMode('live');
    }
  };

  const { markupLoadingState, dataLoadingState } = shaForm;
  const MarkupErrorRender = markupLoadingError ?? MarkupLoadingError;

  return (
    <ShaSpin
      spinning={(showMarkupLoadingIndicator && markupLoadingState.status === 'loading') || (showDataLoadingIndicator && dataLoadingState.status === 'loading')}
      tip={dataLoadingState.hint}
      spinIconSize={40}
    >
      <ConfigurableComponent canConfigure={canConfigure} onStartEdit={openInDesigner}>
        {(componentState, BlockOverlay) => (
          <div className={classNames(componentState.wrapperClassName, props.className)}>
            <BlockOverlay>
              <EditViewMsg persistedFormProps={showFormInfoOverlay ? shaForm.form : undefined} />
            </BlockOverlay>
            <ShaFormProvider shaForm={shaForm}>
              <ParentProvider
                model={null}
                formMode={shaForm.formMode}
                formFlatMarkup={shaForm.flatStructure}
                formApi={shaForm.getPublicFormApi()}
              >
                {markupLoadingState.status === 'ready' && (
                  <>
                    {dataLoadingState.status === 'failed'
                      ? (
                        <DataLoadingError dataLoadingState={dataLoadingState} />
                      )
                      : isDefined(shaForm.flatStructure) && isDefined(shaForm.settings)
                        ? dataLoadingState.status === 'ready' && (
                          <FormWithFlatMarkup<Values>
                            {...props}
                            isActionsOwner={isActionsOwner}
                            form={form}
                            initialValues={shaForm.initialValues}
                            formFlatMarkup={shaForm.flatStructure}
                            formSettings={shaForm.settings}
                            persistedFormProps={shaForm.form}
                            onMarkupUpdated={() => {
                              shaForm.reloadMarkup().catch((error) => {
                                console.error('Failed to reload markup', error);
                                throw error;
                              });
                            }}
                            shaForm={shaForm}
                            actions={actions}
                            sections={sections}
                            formComponent={formComponent}
                          />
                        )
                        : (
                          <DataLoadingError dataLoadingState={{ status: "failed", error: { code: null, message: 'Failed to load form markup and settings' } }} />
                        )}
                  </>
                )}
                {markupLoadingState.status === 'failed' && (
                  <MarkupErrorRender formId={formId} markupLoadingState={markupLoadingState} />
                )}
                {markupLoadingState.status === 'loading' && (
                  <></>
                )}
              </ParentProvider>
            </ShaFormProvider>
          </div>
        )}
      </ConfigurableComponent>
    </ShaSpin>
  );
};

export const ConfigurableForm = <Values extends object = object>(props: ConfigurableFormProps<Values>): ReactElement => {
  return (
    <ParentProvider model={null} name={isDefined(props.formId) ? configurableItemIdentifierToString(props.formId) : `form`} isScope>
      <BlockingLoaderProvider level="form">
        <ConfigurableFormInner {...props} />
      </BlockingLoaderProvider>
    </ParentProvider>
  );
};
