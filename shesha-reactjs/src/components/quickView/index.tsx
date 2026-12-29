import { ConfigurableForm, ShaIcon } from '@/components/';
import { ValidationErrors } from '@/components/validationErrors';
import { ConditionalMetadataProvider, DEFAULT_FORM_SETTINGS, FormItemProvider, FormMarkupWithSettings, useHttpClient, useSheshaApplication } from '@/providers';
import { useConfigurationItemsLoader } from '@/providers/configurationItemsLoader';
import { FormIdentifier } from '@/providers/form/models';
import ParentProvider from '@/providers/parentProvider';
import { capPercentageWidth } from '@/utils/style';
import { App, Button, Popover, PopoverProps } from 'antd';
import {
  CSSProperties,
  FC,
  PropsWithChildren,
  ReactNode,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { formItemLayout, getQuickViewInitialValues, loadingBox } from './utils';
import { useStyles } from './styles/styles';
import { IPropertyMetadata } from '@/interfaces/metadata';
import { IEntityTypeIdentifier } from '@/providers/sheshaApplication/publicApi/entities/models';
import { isEntityTypeIdEmpty } from '@/providers/metadataDispatcher/entities/utils';
import { buildUrl } from '@/utils';
import { extractAjaxResponse, IAjaxResponse, IAnyObject } from '@/interfaces';
import { isDefined, isNotEmpty, isNotNullOrWhiteSpace, undefinedIfEmpty } from '@/utils/nullables';
import { extractErrorInfo } from '@/utils/errors';
import { useDeepCompareEffect } from '@/hooks/useDeepCompareEffect';

export const QUICKVIEW_PLACEMENT: PopoverProps['placement'] = 'topLeft';

export interface IQuickViewProps extends PropsWithChildren {
  /** The id or guid for the entity */
  entityId?: string | undefined;
  /** Identifier of the form to display on the modal */
  formIdentifier?: FormIdentifier | undefined;
  /** The Url that details of the entity are retreived */
  getEntityUrl?: string | undefined;
  /** The property from the data to use as the label and title for the popover */
  displayProperty: string;
  /** Metadata properties of value */
  dataProperties?: IPropertyMetadata[] | undefined;
  /** The width of the quickview */
  width?: number | string | undefined;

  entityType?: string | IEntityTypeIdentifier | undefined;

  formType?: string | undefined;

  displayName?: string | undefined;

  initialFormData?: IAnyObject | undefined;

  /** Form arguments passed to ConfigurableForm for data loading (e.g., {id: entityId}) */
  formArguments?: Record<string, unknown> | undefined;

  popoverProps?: PopoverProps | undefined;

  disabled?: boolean | undefined;
  style?: CSSProperties | undefined;
  /** Emotion class for the trigger, carrying the caller's Appearance settings. */
  className?: string | undefined;
  /**
   * Emotion class for the popover panel. The popover is portalled to the body, so it cannot be
   * reached by a descendant selector from the trigger and needs its own class.
   */
  popupClassName?: string | undefined;
  displayType?: 'textTitle' | 'icon' | 'displayProperty' | undefined;
  iconName?: string | undefined;
  textTitle?: string | undefined;
  emptyText?: string | undefined;
}

const QuickView: FC<Omit<IQuickViewProps, 'formType'>> = ({
  children,
  entityId,
  entityType,
  formIdentifier,
  getEntityUrl,
  displayProperty,
  displayName,
  initialFormData,
  formArguments,
  width = 400,
  popoverProps,
  dataProperties = [],
  disabled,
  style,
  className,
  popupClassName,
  displayType,
  iconName,
  textTitle,
  emptyText = 'No Display Name',
}) => {
  // Cap width at 98% if it's a percentage value
  const cappedWidth = useMemo(() => capPercentageWidth(width), [width]);
  const [loadingState, setLoadingState] = useState<'loading' | 'error' | 'success'>('loading');
  const [formData, setFormData] = useState<IAnyObject | undefined>(initialFormData);
  const [formTitle, setFormTitle] = useState(displayName);
  const [formMarkup, setFormMarkup] = useState<FormMarkupWithSettings | undefined>(undefined);
  const { backendUrl, httpHeaders } = useSheshaApplication();
  const { getFormAsync } = useConfigurationItemsLoader();
  const { notification } = App.useApp();
  const { styles, cx } = useStyles();
  const httpClient = useHttpClient();

  // Sync formTitle with displayName prop
  useEffect(() => {
    setFormTitle(displayName);
  }, [displayName]);

  useEffect(() => {
    // Skip markup fetch when using formArguments - the ConfigurableForm will handle loading via formId
    if (isDefined(formArguments)) {
      return;
    }

    // Only fetch markup for backward compatibility when not using formArguments
    if (isDefined(formIdentifier)) {
      getFormAsync({ formId: formIdentifier, skipCache: false })
        .then((response) => {
          const form: FormMarkupWithSettings = {
            formSettings: response.settings ?? DEFAULT_FORM_SETTINGS,
            components: response.markup ?? [],
          };
          setFormMarkup(form);
        })
        .catch(() => {
          setLoadingState('error');
        });
      setLoadingState('loading');
    }
  }, [formIdentifier, formArguments, getFormAsync]);

  // When using formArguments, the form's data loader will handle data fetching
  // Only use manual data fetching logic if formArguments is not provided (backward compatibility)
  useEffect(() => {
    if (isDefined(formArguments) && isDefined(formIdentifier)) {
      // When using formArguments, let the form handle loading via its data loader
      // But only after we have the formIdentifier
      setLoadingState('success');
    } else if (isDefined(formArguments) && !isDefined(formIdentifier)) {
      // Dynamic form id resolution failed
      setLoadingState('error');
    } else if (!isDefined(formArguments) && !isDefined(formData) && isNotNullOrWhiteSpace(entityId) && isDefined(formMarkup)) {
      // Fallback to manual data fetching for backward compatibility
      const getUrl = getEntityUrl ?? formMarkup.formSettings.getUrl;

      // If no GET URL is available, show form without data
      if (!isNotNullOrWhiteSpace(getUrl)) {
        setLoadingState('success');
        return;
      }

      const url = buildUrl(getUrl, { id: entityId });
      httpClient.get<IAjaxResponse<IAnyObject>>(url)
        .then((resp) => {
          const result = extractAjaxResponse(resp.data, 'Error fetching entity data');
          setFormData(result);
          setLoadingState('success');
          if (typeof result[displayProperty] === "string" && result[displayProperty] !== "") setFormTitle(result[displayProperty]);
        })
        .catch((reason) => {
          setLoadingState('error');
          notification.error({ message: <ValidationErrors error={extractErrorInfo(reason)} renderMode="raw" /> });
        });
      setLoadingState('loading');
    } else if (!isDefined(formArguments) && isDefined(formMarkup) && !isNotNullOrWhiteSpace(entityId)) {
      // Form is loaded but no entityId - show form without data
      setLoadingState('success');
    }
  }, [entityId, getEntityUrl, formMarkup, formArguments, backendUrl, httpHeaders, entityType, displayProperty, notification, formIdentifier, formData, httpClient]);

  const formContent = useMemo(() => {
    // When using formArguments, require formIdentifier (data will be loaded by form's data loader)
    // When not using formArguments, require formMarkup (formData is optional for empty forms)
    const canRenderForm = isDefined(formArguments) ? formIdentifier : formMarkup;

    return isDefined(canRenderForm) ? (
      <div className={styles.formLabel}>
        <FormItemProvider namePrefix={undefined}>
          <ConditionalMetadataProvider id="dynamic" modelType={isDefined(formArguments) ? entityType : formMarkup?.formSettings.modelType}>
            <ParentProvider
              name="QuickView"
              formMode="readonly"
              model={{ editMode: 'readOnly', readOnly: true } /* force readonly to show popup dialog always read only */}
            >
              {isDefined(formArguments)
                ? isDefined(formIdentifier) ? ((
                  <ConfigurableForm
                    mode="readonly"
                    {...formItemLayout}
                    // Use formId when available to enable proper data loading (same as dialog mode)
                    formId={formIdentifier}
                    // Use formArguments to enable form's data loader (same as dialog mode)
                    formArguments={formArguments}
                  />
                )) : formIdentifier
                : isDefined(formMarkup) ? ((
                  <ConfigurableForm
                    mode="readonly"
                    {...formItemLayout}
                    // Fall back to markup when not using formArguments (backward compatibility)
                    markup={formMarkup}
                    // Only use initialValues when formArguments is not provided (backward compatibility)
                    initialValues={getQuickViewInitialValues(formData, dataProperties)}
                  />
                )) : formMarkup}
            </ParentProvider>
          </ConditionalMetadataProvider>
        </FormItemProvider>
      </div>
    ) : (
      <></>
    );
  }, [formMarkup, formData, dataProperties, formArguments, formIdentifier, entityType, styles.formLabel]);

  const render = (): ReactNode => {
    if (Boolean(children)) {
      return <div className={cx(styles.innerEntityReferenceButtonBoxStyle, className)}>{children}</div>;
    }

    if (displayType === 'icon') {
      return (
        <Button type="link" className={cx(styles.innerEntityReferenceButtonBoxStyle, className)} style={style}>
          {isNotEmpty(iconName) ? (<ShaIcon iconName={iconName} />) : iconName}
        </Button>
      );
    }

    if (displayType === 'textTitle') {
      return (
        <Button type="link" className={cx(styles.innerEntityReferenceButtonBoxStyle, className)} style={style}>
          {isNotNullOrWhiteSpace(textTitle) ? (
            <span className={styles.innerEntityReferenceSpanBoxStyle}>{textTitle}</span>
          ) : (
            <>
              {loadingBox(styles)}
            </>
          )}
        </Button>
      );
    }

    const renderLoadedContent = (): ReactNode => {
      if (loadingState === 'success') {
        return <span className={styles.innerEntityReferenceSpanBoxStyle}>{undefinedIfEmpty(formTitle) ?? undefinedIfEmpty(displayName) ?? (emptyText)}</span>;
      }
      if (loadingState === 'error') {
        return <span className={styles.innerEntityReferenceSpanBoxStyle}>Quickview not configured properly</span>;
      }
      return null;
    };

    return (
      <Button type="link" className={cx(styles.innerEntityReferenceButtonBoxStyle, className)} style={style}>
        {loadingState === 'loading' ? (
          <>
            {loadingBox(styles)}
          </>
        ) : renderLoadedContent()}
      </Button>
    );
  };

  if (disabled === true)
    return (
      <Button disabled type="link" className={cx(styles.innerEntityReferenceButtonBoxStyle, className)} style={style}>
        <span className={styles.innerEntityReferenceSpanBoxStyle}>{undefinedIfEmpty(formTitle) ?? (emptyText)}</span>
      </Button>
    );

  const title = loadingState === 'error' ? 'Quickview not configured properly' : formTitle;

  return (
    <Popover
      placement={QUICKVIEW_PLACEMENT}
      {...(isDefined(popupClassName) ? { rootClassName: popupClassName } : {})}
      styles={{
        root: typeof cappedWidth === 'string' && /%$/.test(cappedWidth as string) ? { width: cappedWidth } : {},
        content: typeof cappedWidth === 'string' && /%$/.test(cappedWidth as string)
          ? { width: '100%', maxHeight: '80vh', overflowY: 'auto', overflowX: 'auto' }
          : { width: cappedWidth, minWidth: cappedWidth, maxHeight: '80vh', overflowY: 'auto', overflowX: 'auto' },
      }}
      content={formContent}
      title={(
        <div
          style={{
            width: typeof cappedWidth === 'string' && /%$/.test(cappedWidth) ? '100%' : (cappedWidth as number | string),
            textOverflow: 'ellipsis',
            overflow: 'hidden',
            whiteSpace: 'nowrap',
          }}
        >
          {title}
        </div>
      )}
      {...popoverProps}
    >
      {render()}
    </Popover>
  );
};

export const GenericQuickView: FC<IQuickViewProps> = (props) => {
  const { getEntityFormIdAsync } = useConfigurationItemsLoader();
  const [formConfig, setFormConfig] = useState <FormIdentifier | null | undefined> (undefined);
  const { styles, cx } = useStyles();

  // Deep-compare deps: `entityType` and `formIdentifier` are objects that get a fresh
  // reference on every designer re-render (e.g. when unrelated Appearance properties change),
  // which would otherwise re-fire this effect and trigger a redundant GetEntityConfigForm call.
  useDeepCompareEffect(() => {
    // If formIdentifier is provided directly, use it
    if (isDefined(props.formIdentifier)) {
      setFormConfig(props.formIdentifier);
    } else if (!isEntityTypeIdEmpty(props.entityType) && isNotNullOrWhiteSpace(props.formType)) {
      // Otherwise, fetch form ID dynamically using className and formType
      getEntityFormIdAsync(props.entityType, props.formType)
        .then((f) => {
          setFormConfig(f);
        })
        .catch(() => {
          setFormConfig(null);
        });
    }
  }, [props.formIdentifier, props.entityType, props.formType]);

  // Show loading while formConfig is being fetched (undefined)
  // Show error message only when formConfig fetch explicitly failed (null)
  // Don't render anything if we can render the actual QuickView
  if (formConfig === undefined) {
    return (
      <Button type="link" className={cx(styles.innerEntityReferenceButtonBoxStyle, props.className)} style={props.style}>
        {loadingBox(styles)}
      </Button>
    );
  }

  if (formConfig === null) {
    return (
      <Popover
        placement={QUICKVIEW_PLACEMENT}
        {...(isDefined(props.popupClassName) ? { rootClassName: props.popupClassName } : {})}
        content="Quickview not configured properly"
        title="Quickview not configured properly"
      >
        <Button
          type="link"
          className={cx(styles.innerEntityReferenceButtonBoxStyle, props.className)}
          style={props.style}
          aria-label="Quickview configuration error"
        >
          <span className={styles.innerEntityReferenceSpanBoxStyle}>
            {undefinedIfEmpty(props.displayName) ?? ('Configuration Error')}
          </span>
        </Button>
      </Popover>
    );
  }

  return <QuickView {...props} formIdentifier={formConfig} />;
};

export default QuickView;
