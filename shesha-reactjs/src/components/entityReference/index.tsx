import { GenericQuickView } from '@/components/quickView';
import { IConfigurableActionConfiguration } from '@/interfaces/configurableAction';
import { StandardNodeTypes } from '@/interfaces/formComponent';
import { IKeyValue } from '@/interfaces/keyValue';
import { IPropertyMetadata, isPropertiesArray } from '@/interfaces/metadata';
import {
  ButtonGroupItemProps,
  FormIdentifier,
  useConfigurableActionDispatcher,
  useHttpClient,
  useMetadataDispatcher,
  useSheshaApplication,
} from '@/providers';
import { useConfigurationItemsLoader } from '@/providers/configurationItemsLoader';
import { useDeepCompareEffect } from '@/hooks/useDeepCompareEffect';
import { ModalFooterButtons } from '@/providers/dynamicModal/models';
import { useAvailableConstantsData } from '@/providers/form/utils';
import { App, Button, Spin } from 'antd';
import { CSSProperties, FC, useCallback, useEffect, useMemo, useState } from 'react';
import * as React from 'react';
import { addPx, capPercentageWidth } from '@/utils/style';
import { useStyles } from './styles/styles';
import { IEntityTypeIdentifier } from '@/providers/sheshaApplication/publicApi/entities/models';
import { getEntityTypeIdentifierQueryParams, isEntityTypeIdEmpty } from '@/providers/metadataDispatcher/entities/utils';
import { buildUrl } from '@/utils';
import { extractAjaxResponse, IAjaxResponse, IAnyObject } from '@/interfaces';
import { ShaIcon } from '../shaIcon';
import ShaLink from '../shaLink';
import { ValidationErrors } from '../validationErrors';
import { getFirstNonEmptyStringPropertyOrUndefined } from '@/utils/object';
import { isDefined, isNotEmpty, isNotNullOrWhiteSpace, isNullOrWhiteSpace, undefinedIfEmpty } from '@/utils/nullables';
import { extractErrorInfo } from '@/utils/errors';
import { isNonEmptyArray } from '@/utils/array';

type EntityReferenceTypes = 'NavigateLink' | 'Quickview' | 'Dialog';

/**
 * Represents the possible value types for an entity reference.
 * Can be a string (GUID), a number (ID), an object with entity metadata, or null/undefined.
 * When an object, it may include:
 * - id: The entity's unique identifier
 * - _className: The entity's type/class name
 * - _displayName: The entity's display name
 * - Any additional properties for display (accessed via displayProperty)
 */
export type EntityReferenceValue = null | string | { id?: string; _className?: string; _displayName?: string; [key: string]: unknown };

export interface IEntityReferenceProps {
  // common properties
  entityReferenceType: EntityReferenceTypes;
  value?: EntityReferenceValue | undefined;
  disabled?: boolean | undefined;
  placeholder?: string | undefined;
  entityType?: string | IEntityTypeIdentifier | undefined;
  formSelectionMode: 'name' | 'dynamic';

  /** The Url that details of the entity are retreived */
  getEntityUrl?: string | undefined;
  /** The property froom the data to use as the label and title for the popover */
  displayProperty: string | undefined;
  /** From identifier for navigate/dialog/quickview  */
  formIdentifier?: FormIdentifier | undefined;
  /** View type for navigate/dialog/quickview  */
  formType?: string | undefined;

  // Quickview properties
  quickviewWidth?: number | string | undefined;

  // Dialog properties
  modalTitle?: string | undefined;
  showModalFooter?: boolean | undefined;
  additionalProperties?: IKeyValue[] | undefined;
  modalWidth?: number | string | undefined;
  footerButtons?: ModalFooterButtons | undefined;
  buttons?: ButtonGroupItemProps[] | undefined;
  /**
   * If specified, the form data will not be fetched, even if the GET Url has query parameters that can be used to fetch the data.
   * This is useful in cases whereby one form is used both for create and edit mode
   */
  skipFetchData?: boolean | undefined;
  /** What http verb to use when submitting the form. Used in conjunction with `showModalFooter` */
  submitHttpVerb?: 'POST' | 'PUT' | undefined;

  // Dialog action properties
  handleSuccess: boolean;
  onSuccess?: IConfigurableActionConfiguration | undefined;
  handleFail: boolean;
  onFail?: IConfigurableActionConfiguration | undefined;
  style?: CSSProperties | undefined;
  /**
   * Read-only mode. Distinct from `disabled`: read-only shows the resolved display text as plain,
   * selectable text with no navigation at all, while `disabled` keeps the link shape but greys it
   * out and takes it out of the tab order.
   */
  readOnly?: boolean | undefined;
  /** Emotion class carrying the caller's Appearance settings. */
  className?: string | undefined;
  /**
   * Emotion class for the Quickview popover. Separate from `className` because the popover is
   * portalled to the body, so no descendant selector from the trigger can reach it.
   */
  popupClassName?: string | undefined;
  /** Emotion class for the Dialog modal, portalled to the body for the same reason. */
  modalClassName?: string | undefined;
  displayType?: 'textTitle' | 'icon' | 'displayProperty' | undefined;
  iconName?: string | undefined;
  textTitle?: string | undefined;
}

export const EntityReference: FC<IEntityReferenceProps> = (props) => {
  const { executeAction } = useConfigurableActionDispatcher();
  const { notification } = App.useApp();

  const { getEntityFormIdAsync } = useConfigurationItemsLoader();
  const { backendUrl, httpHeaders } = useSheshaApplication();
  const httpClient = useHttpClient();
  const { getMetadata } = useMetadataDispatcher();
  const executionContext = useAvailableConstantsData();

  // Style used only for the empty-state buttons (no value / not configured). With no content and
  // the default `width: auto`, the link button collapses to a thin sliver, so any configured
  // background/border renders as a small blob (most visible in the designer and preview, where
  // there is no bound value). When the width would collapse, fall back to full width so the empty
  // field reads as a proper box like its siblings. An explicitly configured width is respected,
  // and the with-value rendering is left untouched.
  const emptyStateStyle = useMemo((): CSSProperties | undefined => {
    const width = props.style?.width;
    return width == null || width === 'auto' ? { ...props.style, width: '100%' } : props.style;
  }, [props.style]);

  const [formIdentifier, setFormIdentifier] = useState<FormIdentifier | undefined>(() =>
    props.formSelectionMode === 'name' && isDefined(props.formIdentifier)
      ? props.formIdentifier
      : undefined,
  );
  const [fetched, setFetched] = useState(false);
  const [properties, setProperties] = useState<IPropertyMetadata[]>([]);

  // Extract entity ID - handles both string (GUID) and object ({id, _className, _displayName}) formats
  const entityId = useMemo<string | undefined>(() => {
    if (!isDefined(props.value)) return undefined;
    if (typeof props.value === 'string') return props.value;
    if (typeof props.value === 'number') return props.value;
    // For objects, only return the id (or undefined if missing)
    return props.value.id;
  }, [props.value]);

  // Extract entity type - handles both string (GUID) and object formats
  const entityType = useMemo(() => {
    if (isDefined(props.entityType)) return props.entityType;
    if (isDefined(props.value) && typeof props.value === 'object') {
      return props.value._className as string | undefined;
    }
    return undefined;
  }, [props.entityType, props.value]);

  const [displayText, setDisplayText] = useState<string>(() => {
    if (!isDefined(props.value))
      return props.placeholder ?? '';
    if (typeof props.value === 'string') return ''; // String GUID - will be fetched
    if (typeof props.value === 'object') {
      return getFirstNonEmptyStringPropertyOrUndefined(props.value, [props.displayProperty ?? "", "_displayName"]) ?? "";
    }
    return '';
  });
  const formType = props.formType ?? (props.entityReferenceType === 'Quickview' ? 'quickview' : 'details');

  const { styles, cx } = useStyles();

  // Deep-compare deps: `entityType` is an object that gets a fresh reference on every
  // designer re-render (e.g. when unrelated Appearance/Quickview-width properties change),
  // which would otherwise re-fire this effect and trigger a redundant GetEntityConfigForm call.
  useDeepCompareEffect(() => {
    const fetchFormId = async (): Promise<void> => {
      if (
        props.formSelectionMode === 'dynamic' &&
        !isEntityTypeIdEmpty(entityType) &&
        isNotNullOrWhiteSpace(formType)
      ) {
        try {
          const formid = await getEntityFormIdAsync(entityType, formType);
          setFormIdentifier({ name: formid.name, module: formid.module ?? null });
        } catch (error) {
          console.error('Error fetching form ID:', error);
        }
      }
    };

    fetchFormId().catch((error) => {
      console.error('Failed to fetch form ID', error);
      throw error;
    });
  }, [entityType, formType, props.formSelectionMode, props.entityReferenceType]);

  useEffect(() => {
    const fetchMetadata = async (): Promise<void> => {
      if (!isEntityTypeIdEmpty(entityType)) {
        try {
          const res = await getMetadata({ modelType: entityType, dataType: null });
          setProperties(isPropertiesArray(res?.properties) ? res.properties : []);
        } catch (error) {
          console.error('Error fetching metadata:', error);
        }
      }
    };

    fetchMetadata().catch((error) => {
      console.error('Failed to fetch metadata', error);
      throw error;
    });
  }, [entityType, getMetadata]);

  useEffect(() => {
    // Fetch minimal data needed for display text
    // Quickview needs display text for the button/trigger, but the form will handle comprehensive data loading

    // Determine if we need to fetch: if we don't have display text or if value is not an object with display properties
    // Handles both binding scenarios:
    // 1. value as GUID string: "guid-string"
    // 2. value as object: {id: "guid-string", _className: "EntityName", _displayName: "Display Name"}
    /* `Entities/Get` resolves the row by entity type, so it cannot be called without one: with the
       type missing the request carries no `name`/`entityType` at all and the backend fails its own
       null guard, surfacing as "An internal error occurred during your request! Value must not be
       null". A custom Get Entity URL addresses the entity itself, so it needs no type. */
    const canResolveEntity = isNotNullOrWhiteSpace(props.getEntityUrl) || !isEntityTypeIdEmpty(entityType);

    const needsFetch = isNotEmpty(entityId) ? (canResolveEntity && ((
      !isDefined(props.value) || // No value at all
      typeof props.value === 'string' || // Value is a GUID string (needs fetch for display name)
      (typeof props.value === 'object' && !isNotNullOrWhiteSpace(props.value._displayName) && !isNullOrWhiteSpace(props.displayProperty) && !isDefined(props.value[props.displayProperty])) // Object exists but missing display properties
    ))) : entityId;

    if (!fetched && needsFetch === true) {
      const queryParams = {
        id: entityId,
        properties: `id ${isNotNullOrWhiteSpace(props.displayProperty) ? props.displayProperty : ''} _displayName`,
      };

      const url = isNotNullOrWhiteSpace(props.getEntityUrl)
        ? buildUrl(props.getEntityUrl, queryParams)
        : buildUrl(`/api/services/app/Entities/Get`, { ...queryParams, ...getEntityTypeIdentifierQueryParams(entityType) });

      httpClient.get<IAjaxResponse<IAnyObject>>(url)
        .then((resp) => {
          const result = extractAjaxResponse(resp.data, 'Error fetching entity data');
          const displayValue = getFirstNonEmptyStringPropertyOrUndefined(result, [props.displayProperty ?? "", "_displayName"]) ?? 'No Display Name';
          setDisplayText(displayValue);
          setFetched(true);
        })
        .catch((error) => {
          notification.error({ message: <ValidationErrors error={extractErrorInfo(error)} renderMode="raw" /> });
          setFetched(true); // Set fetched to true even on error to prevent infinite loading
        });
    } else if (!fetched) {
      // For cases where no data fetch is needed, set fetched to true immediately
      setFetched(true);
    }
  }, [fetched, entityId, props.getEntityUrl, entityType, backendUrl, displayText, httpHeaders, notification, props.displayProperty, props.value, httpClient]);

  useEffect(() => {
    setFetched(false);
    // Try to get display text from existing value - handles both string (GUID) and object formats
    let displayValue = '';
    if (!isDefined(props.value)) {
      displayValue = props.placeholder ?? '';
    } else if (typeof props.value === 'string') {
      displayValue = ''; // String GUID - will be fetched
    } else if (typeof props.value === 'object') {
      const propValue = !isNullOrWhiteSpace(props.displayProperty) ? props.value[props.displayProperty] : undefined;
      displayValue = (undefinedIfEmpty(typeof propValue === 'string' ? propValue : '') ?? undefinedIfEmpty(props.value._displayName) ?? (''));
    }
    setDisplayText(displayValue);
  }, [entityId, entityType, props.placeholder, props.value, props.displayProperty]);

  useEffect(() => {
    if (isDefined(props.formIdentifier)) {
      setFormIdentifier(props.formIdentifier);
    }
  }, [props.formIdentifier]);

  /* Dialog */
  const dialogExecute = useCallback((event: React.MouseEvent<HTMLElement, MouseEvent>): void => {
    event.stopPropagation(); // Don't collapse the CollapsiblePanel when clicked

    const actionConfiguration: IConfigurableActionConfiguration = {
      _type: StandardNodeTypes.ConfigurableActionConfig,
      actionName: 'Show Dialog',
      actionOwner: 'shesha.common',
      handleSuccess: props.handleSuccess,
      handleFail: props.handleFail,
      onFail: props.onFail,
      onSuccess: props.onSuccess,
      actionArguments: {
        formId: formIdentifier,
        modalTitle: props.modalTitle,
        buttons: props.buttons,
        footerButtons: props.footerButtons,
        additionalProperties:
          isNonEmptyArray(props.additionalProperties)
            ? props.additionalProperties.some((p) => p.key === 'id')
              ? props.additionalProperties
              : [{ key: 'id', value: '{{entityReference.id}}' }, ...props.additionalProperties]
            : [{ key: 'id', value: '{{entityReference.id}}' }],
        modalWidth: addPx(props.modalWidth, executionContext),
        wrapClassName: props.modalClassName,
        skipFetchData: props.skipFetchData ?? false,
        submitHttpVerb: props.submitHttpVerb ?? 'PUT',
      },
    };

    const evaluationContext = {
      ...executionContext,
      entityReference: { id: entityId, entity: props.value },
    };

    void executeAction({
      actionConfiguration: actionConfiguration,
      argumentsEvaluationContext: evaluationContext,
    });
  }, [
    executeAction,
    executionContext,
    entityId,
    props.value,
    formIdentifier,
    props.handleSuccess,
    props.handleFail,
    props.onFail,
    props.onSuccess,
    props.modalTitle,
    props.buttons,
    props.footerButtons,
    props.additionalProperties,
    props.modalWidth,
    props.modalClassName,
    props.skipFetchData,
    props.submitHttpVerb,
  ]);

  const displayTextByType = useMemo((): React.ReactNode => {
    const displayIfNotIcon = props.displayType === 'textTitle' ? props.textTitle : (typeof displayText === 'string' ? displayText : undefined);

    return props.displayType === 'icon' && !isNullOrWhiteSpace(props.iconName)
      ? (
        <ShaIcon iconName={props.iconName} style={props.style} />
      )
      : isNotNullOrWhiteSpace(displayIfNotIcon);
  }, [props.displayType, props.iconName, props.style, props.textTitle, displayText]);

  const content = useMemo(() => {
    // Show loading state for all modes when data is not yet fetched
    if (!fetched)
      return (
        <Button type="link" className={cx(styles.innerEntityReferenceButtonBoxStyle, props.className)} style={props.style}>
          <span className={styles.innerEntityReferenceSpanBoxStyle} title={typeof displayText === 'string' ? displayText : undefined}>
            <Spin size="small" className={styles.spin} />
            <span className={styles.inlineBlock}>Loading...</span>
          </span>
        </Button>
      );

    /* Read-only: show the resolved display text as plain, selectable text. No link, no quickview
       and no dialog — everything that would let the user navigate away from a field they are only
       meant to read is suppressed, in this mode and in the disabled one below. */
    if (props.readOnly === true)
      return (
        <span
          className={cx(styles.innerEntityReferenceButtonBoxStyle, props.className)}
          style={props.style}
          title={props.displayType === 'textTitle' ? props.textTitle : (typeof displayText === 'string' ? displayText : undefined)}
        >
          <span className={styles.innerEntityReferenceSpanBoxStyle}>
            {displayTextByType}
          </span>
        </span>
      );

    if (props.disabled === true && props.entityReferenceType !== 'Quickview')
      return (
        <ShaLink disabled={true} className={props.className} linkToForm={formIdentifier} params={{ id: entityId }} style={props.style}>
          <span className={styles.innerEntityReferenceSpanBoxStyle} title={props.displayType === 'textTitle' ? props.textTitle : (typeof displayText === 'string' ? displayText : undefined)}>
            {displayTextByType}
          </span>
        </ShaLink>
      );

    if (props.entityReferenceType === 'NavigateLink')
      return (
        <ShaLink className={props.className} linkToForm={formIdentifier} params={{ id: entityId }} style={props.style}>
          <span className={styles.innerEntityReferenceSpanBoxStyle} title={props.displayType === 'textTitle' ? props.textTitle : (typeof displayText === 'string' ? displayText : undefined)}>
            {displayTextByType}
          </span>
        </ShaLink>
      );

    if (props.entityReferenceType === 'Quickview') {
      // Cap quickview width at 98% if it's a percentage value
      const cappedWidth = capPercentageWidth(props.quickviewWidth);
      const entityId = typeof props.value === 'object' ? props.value?.id : props.value;
      return (
        <GenericQuickView
          displayProperty={props.displayProperty ?? ""}
          displayName={displayText as string}
          dataProperties={properties}
          entityId={entityId}
          entityType={entityType}
          getEntityUrl={props.getEntityUrl}
          width={addPx(cappedWidth, executionContext)}
          formIdentifier={formIdentifier}
          formType={formType}
          // Pass formArguments with entity ID to enable form's data loader (same algorithm as dialog mode)
          formArguments={{ id: entityId }}
          disabled={props.disabled}
          style={props.style}
          className={props.className}
          popupClassName={props.popupClassName}
          displayType={props.displayType}
          iconName={props.iconName}
          textTitle={props.textTitle}
        />
      );
    }

    return (
      <Button type="link" onClick={dialogExecute} className={cx(styles.innerEntityReferenceButtonBoxStyle, props.className)} style={props.style}>
        <span className={styles.innerEntityReferenceSpanBoxStyle} title={props.displayType === 'textTitle' ? props.textTitle : (typeof displayText === 'string' ? displayText : undefined)}>{displayTextByType}</span>
      </Button>
    );
  }, [fetched, styles, cx, props, displayText, formIdentifier, entityId, displayTextByType, dialogExecute, properties, entityType, formType, executionContext]);

  if (props.formSelectionMode === 'name' && !isDefined(props.formIdentifier))
    return (
      <Button type="link" disabled className={cx(styles.innerEntityReferenceButtonBoxStyle, props.className)} style={emptyStateStyle}>
        <span className={styles.innerEntityReferenceSpanBoxStyle} title="Form identifier is not configured">Form identifier is not configured</span>
      </Button>
    );

  // Handle empty/null/undefined values - works for both string and object formats
  if (!isDefined(props.value) || !isNotNullOrWhiteSpace(entityId))
    return (
      <Button type="link" disabled className={cx(styles.innerEntityReferenceButtonBoxStyle, props.className)} style={emptyStateStyle}>
        <span className={styles.innerEntityReferenceSpanBoxStyle} title={typeof displayText === 'string' ? displayText : undefined}>{displayText as string}</span>
      </Button>
    );

  return content;
};
