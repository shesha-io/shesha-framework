import { ValidateErrorEntity } from '@/interfaces';
import { DEFAULT_FORM_SETTINGS, useSheshaApplication } from '@/providers';
import { useDelayedUpdateOrUndefined } from '@/providers/delayedUpdateProvider';
import { resolveFormLayout, ROOT_COMPONENT_KEY } from '@/providers/form/models';
import { useThemeState } from '@/providers/theme';
import { ComponentsContainerProvider } from '@/providers/form/nesting/containerContext';
import { useShaFormInstance } from '@/providers/form/providers/shaFormProvider';
import { Button, ConfigProvider, Form, Result, theme as antdTheme } from 'antd';
import classNames from 'classnames';
import Link from 'next/link';
import { PropsWithChildren, ReactNode, useCallback } from 'react';
import { ShaSpin } from '..';
import ComponentsContainer from '../formDesigner/containers/componentsContainer';
import { ComponentsContainerForm } from '../formDesigner/containers/componentsContainerForm';
import { IConfigurableFormRendererProps } from './models';
import { useStyles } from './styles/styles';
import { extractErrorInfo } from '@/utils/errors';
import { isDefined, isNullOrWhiteSpace } from '@/utils';
import { useIsInFormDesigner } from '@/providers/formDesigner';

export const ConfigurableFormRenderer = <Values extends object = object>({
  children,
  form,
  parentFormValues,
  initialValues,
  beforeSubmit,
  onFinish,
  onFinishFailed,
  onSubmittedFailed,
  showDataSubmitIndicator = true,
  formComponent,
  ...props
}: PropsWithChildren<IConfigurableFormRendererProps<Values>>): ReactNode => {
  const { getPayload: getDelayedUpdates } = useDelayedUpdateOrUndefined() ?? {};

  const shaForm = useShaFormInstance();
  const { settings: formSettings = DEFAULT_FORM_SETTINGS, setValidationErrors } = shaForm;
  shaForm.setDataSubmitContext({ getDelayedUpdates });

  const { styles } = useStyles();
  const { anyOfPermissionsGranted } = useSheshaApplication();
  const { theme } = useThemeState();
  const isInDesigner = useIsInFormDesigner();

  const onValuesChangeInternal = useCallback((_changedValues: Partial<Values>, values: Values): void => {
    shaForm.setFormData({ values: values, mergeValues: true });
  }, [shaForm]);

  const onFinishInternal = useCallback(async (): Promise<void> => {
    setValidationErrors(undefined);

    try {
      await shaForm.submitData();
    } catch (error) {
      onSubmittedFailed?.();
      setValidationErrors(extractErrorInfo(error));
      console.error('Submit failed: ', error);
    }
  }, [shaForm, onSubmittedFailed, setValidationErrors]);

  const onFinishFailedInternal = useCallback((errorInfo: ValidateErrorEntity<Values>): void => {
    setValidationErrors(undefined);
    onFinishFailed?.(errorInfo);
  }, [setValidationErrors, onFinishFailed]);

  // Layout, colon and spans the form did not set (or inherits) come from the theme's Form Span settings.
  const formLayout = resolveFormLayout({ ...formSettings, isSettingsForm: shaForm.isSettingsForm }, theme);
  const mergedProps = {
    layout: props.layout ?? formLayout.layout,
    labelCol: props.labelCol ?? formLayout.labelCol,
    wrapperCol: props.wrapperCol ?? formLayout.wrapperCol,
    ...(formLayout.labelAlign !== undefined ? { labelAlign: formLayout.labelAlign } : {}),
    // Omit the key when unresolved: exactOptionalPropertyTypes rejects an explicit `colon: undefined` on FormProps.
    ...(formLayout.colon !== undefined ? { colon: formLayout.colon } : {}),
  };

  if (!isInDesigner && formSettings.access === 4 && !anyOfPermissionsGranted(formSettings.permissions || [])) {
    return (
      <Result
        status="403"
        style={{ height: '100vh - 55px' }}
        title="403"
        subTitle="Sorry, you are not authorized to access this page."
        extra={(
          <Button type="primary">
            <Link href="/">
              Back Home
            </Link>
          </Button>
        )}
      />
    );
  }

  const { dataSubmitState } = shaForm;

  /* User-configured forms are authored against a light surface and carry their own configured
     appearance, so they must render the same way whatever the app's light/dark setting is.
     Settings forms are framework chrome and follow the theme like the rest of the UI. */
  const followsAppTheme = shaForm.isSettingsForm;

  const content = (
    <ComponentsContainerProvider ContainerComponent={ComponentsContainerForm}>
      <ShaSpin spinning={showDataSubmitIndicator && dataSubmitState.status === 'loading'} tip="Saving data...">
        <Form
          {...(isDefined(formComponent) ? { component: formComponent } : {})}
          {...(form ? { form } : {})}
          labelWrap
          size={props.size}
          onFinish={onFinishInternal}
          onFinishFailed={onFinishFailedInternal}
          onValuesChange={onValuesChangeInternal}
          {...(initialValues ? { initialValues } : {})}
          className={classNames(styles.shaForm, { [styles.shaConfiguredForm]: !followsAppTheme }, props.className)}
          {...mergedProps}
          {...(shaForm.form && !isNullOrWhiteSpace(shaForm.form.id) ? { "data-sha-form-id": shaForm.form.id } : {})}
          {...(shaForm.form && !isNullOrWhiteSpace(shaForm.form.module) && !isNullOrWhiteSpace(shaForm.form.name) ? { "data-sha-form-name": `${shaForm.form.module}/${shaForm.form.name}` } : {})}
        >
          <ComponentsContainer containerId={ROOT_COMPONENT_KEY} name="form" />
          {children}
        </Form>
      </ShaSpin>
    </ComponentsContainerProvider>
  );

  return followsAppTheme
    ? content
    : <ConfigProvider theme={{ algorithm: antdTheme.defaultAlgorithm }}>{content}</ConfigProvider>;
};
