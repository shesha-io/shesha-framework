/* eslint @typescript-eslint/no-use-before-define: 0 */
import ConditionalWrap from '@/components/conditionalWrapper';
import { ShaSpin } from '@/components/shaSpin';
import { Show } from '@/components/show';
import { ValueRenderer } from '@/components/valueRenderer/index';
import { useDeepCompareMemo } from '@/hooks';
import { useFormComponentStyles } from '@/hooks/formComponentHooks';
import { useDeepCompareEffect } from '@/hooks/useDeepCompareEffect';
import { IAnyObject } from '@/interfaces';
import { configurableItemIdentifierToString } from '@/interfaces/configurableItems';
import { DEFAULT_FORM_SETTINGS, FormFullName, FormIdentifier, HttpClientApi, IFormDto, IPersistedFormProps, useAppConfigurator, useConfigurableActionDispatcher, useShaFormInstance } from '@/providers';
import { useConfigurationItemsLoader } from '@/providers/configurationItemsLoader';
import { ConfigurationLoadingError } from '@/providers/configurationItemsLoader/errors';
import { IDataContextsData } from '@/providers/dataContextManager/models';
import { ITableRowData, RowSelection } from '@/providers/dataTable/interfaces';
import { IFormApi } from '@/providers/form/formApi';
import { executeScriptSync, formDtop2PersistedFormProps, getStyle, isFormFullName, useAvailableConstantsData } from '@/providers/form/utils';
import { getEntityTypeName, isEntityTypeIdEqual } from '@/providers/metadataDispatcher/entities/utils';
import { IEntityTypeIdentifier } from '@/providers/sheshaApplication/publicApi/entities/models';
import { getNestedPropertyValueByPath } from '@/utils/dotnotation';
import { getClassNameOrUndefined } from '@/utils/entity';
import { isDefined, isNotNullOrWhiteSpace, isNullOrWhiteSpace } from '@/utils/nullables';
import { toCamelCase } from '@/utils/string';
import { PlusOutlined } from '@ant-design/icons';
import { Button, Checkbox, Collapse, Divider, Radio, Typography } from 'antd';
import classNames from 'classnames';
import isEqual from 'lodash/isEqual';
import moment from 'moment';

import {
  CSSProperties,
  FC,
  ReactElement,
  ReactNode,
  RefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import * as React from 'react';
import { usePrevious } from 'react-use';
import { EmptyState } from "..";
import AttributeDecorator from '../attributeDecorator';
import FormInfo from '../configurableForm/formInfo';
import DataListItemCreateModal from './createModal';
import { DataListItemRenderer } from './itemRenderer';
import { GroupLevelInfo, GroupLevels, GrouppedRow, IDataListProps, NewItemInitializer, RowOrGroup, RowsGroup } from './models';
import { useStyles } from './styles/styles';

const isInteractiveTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof Element)) return false;

  const isInPortal =
    target.closest('.ant-select-dropdown') ?? target.closest('.ant-picker-dropdown') ?? target.closest('.ant-dropdown') ?? target.closest('.ant-drawer') ?? target.closest('.ant-tooltip') ?? (target.closest('.ant-modal'));

  if (isDefined(isInPortal)) return true;

  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    tag === 'BUTTON' ||
    !!isDefined(target.closest('.ant-select')) ||
    !!isDefined(target.closest('.ant-picker')) ||
    !!isDefined(target.closest('.ant-input-number')) ||
    !!isDefined(target.closest('.ant-checkbox')) ||
    !!isDefined(target.closest('.ant-radio')) ||
    !!isDefined(target.closest('.ant-switch')) ||
    !!isDefined(target.closest('.ant-slider')) ||
    !!isDefined(target.closest('.ant-rate')) ||
    !!isDefined(target.closest('.ant-upload')) ||
    !!isDefined(target.closest('.sha-form-cell')) ||
    !!isDefined(target.closest('[contenteditable="true"]'))
  );
};

/**
 * Match a selected row against a rendered item. Prefers `id` so that sorting, filtering or paging
 * can't shift the match onto the wrong row, and falls back to the positional index for rows that
 * have no id yet (e.g. newly added, unsaved items).
 */
const isSameRow = (
  selectedId: string | undefined,
  selectedIndex: number | undefined,
  itemId: string | undefined,
  itemIndex: number,
): boolean =>
  isDefined(selectedId) && isDefined(itemId) ? selectedId === itemId : selectedIndex === itemIndex;

interface EntityForm {
  entityType: string | IEntityTypeIdentifier;
  isFetchingFormId?: boolean;
  formId: FormIdentifier | undefined;
  formType?: string | undefined;
  isFetchingFormConfiguration?: boolean | undefined;
  formConfiguration: IFormDto | undefined | null;
}

const EMPTY_SELECTED_ROWS: ITableRowData[] = [];
const EMPTY_SELDECTED_IDS: string[] = [];
const EMPTY_RECORDS: ITableRowData[] = [];

type EntityFormAttributeNames = 'data-sha-datalist-item-type' | 'data-sha-parent-form-id' | 'data-sha-parent-form-name' | 'data-sha-form-id' | 'data-sha-form-name';
type EntityFormAttribute = Partial<Record<EntityFormAttributeNames, string>>;

export const DataList: FC<IDataListProps> = ({
  id,
  formId,
  formType,
  createFormId,
  createFormType,
  formSelectionMode,
  formIdExpression,
  selectionMode,
  selectedRow,
  selectedRows = EMPTY_SELECTED_ROWS,
  onSelectRow,
  onClearSelectedRow,
  onMultiSelectRows,
  onSelectedIdsChanged,
  records = EMPTY_RECORDS,
  isFetchingTableData,
  entityType,
  selectedIds = EMPTY_SELDECTED_IDS,
  changeSelectedIds,
  orientation = 'vertical',
  grouping,
  groupingMetadata,
  collapsible,
  collapseByDefault,
  groupStyle,
  canAddInline = false,
  canEditInline = false,
  canDeleteInline = false,
  createAction,
  updateAction,
  deleteAction,
  inlineEditMode,
  inlineSaveMode,
  actionRef,
  noDataIcon,
  noDataSecondaryText,
  noDataText,
  cardHeight,
  showBorder,
  cardSpacing,
  style,
  showEditIcons = true,
  gap,
  onRowDeleteSuccessAction,
  onListItemClick,
  onListItemHover,
  onListItemSelect,
  onSelectionChange,
  ...props
}) => {
  const { styles, theme } = useStyles();

  interface IFormIdDictionary {
    [key: string]: Promise<FormFullName>;
  }

  const loadedFormId = useRef<IFormIdDictionary>({});

  const entityForms = useRef<EntityForm[]>([]);
  const entityFormInfo = useRef<EntityForm>(undefined);
  const createFormInfo = useRef<EntityForm>(undefined);

  const [content, setContent] = useState<React.JSX.Element[]>([]);
  const rows = useRef<ReactNode[]>([]);

  const shaForm = useShaFormInstance();

  useDeepCompareEffect(() => {
    entityForms.current = [];
    entityFormInfo.current = undefined;
    createFormInfo.current = undefined;
  }, [formId, formType, createFormId, createFormType, entityType, formSelectionMode]);

  // `selectedIds` has to be here: in multiple mode the rendered `selected` flag is derived from it,
  // and it can change without `selectedRows` changing (a controlled update from the parent, or a
  // direct `changeSelectedIds` call), which would otherwise leave every checkbox stale.
  useDeepCompareEffect(() => {
    updateContent();
  }, [selectedRow, selectedRows, selectedIds, selectionMode]);

  const allData = useAvailableConstantsData();
  const { executeAction, useActionDynamicContext } = useConfigurableActionDispatcher();

  const dynamicContext = useActionDynamicContext(props.dblClickActionConfiguration);

  const computedGroupStyle = getStyle(groupStyle, allData.data);

  const [createModalOpen, setCreateModalOpen] = useState<boolean>(false);

  const onSelectRowLocal = (index: number, row: ITableRowData): void => {
    if (selectionMode === 'none') return;

    if (selectionMode === 'multiple') {
      let selected = [...selectedIds];
      const wasSelected = selectedIds.find((x) => x === row.id);

      if (isNotNullOrWhiteSpace(wasSelected)) {
        // Deselecting - don't trigger onListItemSelect
        selected = selected.filter((x) => x !== row.id);
      } else {
        // Selecting - trigger onListItemSelect event
        if (isDefined(onListItemSelect)) {
          onListItemSelect(index, row);
        }
        selected = [...selected, row.id];
      }

      changeSelectedIds(selected);

      const updatedSelection = records.map<RowSelection<ITableRowData>>((item, index) => {
        return { isSelected: isNotNullOrWhiteSpace(selected.find((x) => x === item.id)), index, id: item.id, original: item };
      });

      onMultiSelectRows(updatedSelection);

      // Trigger onSelectionChange event
      if (isDefined(onSelectionChange)) {
        const selectedItems = records.filter((item) => selected.includes(item.id));
        const selectedIndices = records.map((item, idx) => selected.includes(item.id) ? idx : -1).filter((idx) => idx !== -1);
        onSelectionChange(selectedItems, selectedIndices);
      }
    } else {
      // Single selection mode. Match on id where possible so the toggle agrees with the `selected`
      // flag used for rendering - matching purely on index disagrees with it once rows are sorted,
      // filtered or paged.
      const isCurrentlySelected =
        isDefined(selectedRow) && isSameRow(selectedRow.id, selectedRow.index, row.id, index);

      if (isCurrentlySelected) {
        // Deselecting - don't trigger onListItemSelect
        onClearSelectedRow();

        // Trigger onSelectionChange event for deselection
        if (isDefined(onSelectionChange)) {
          onSelectionChange([], []);
        }
      } else {
        // Selecting - trigger onListItemSelect event
        if (isDefined(onListItemSelect)) {
          onListItemSelect(index, row);
        }

        if (isDefined(onSelectRow)) onSelectRow(index, row);

        // Trigger onSelectionChange event for single selection
        if (isDefined(onSelectionChange)) {
          onSelectionChange([row], [index]);
        }
      }
    }
  };

  const onSelectAllRowsLocal = (val: boolean): void => {
    const newSelectedIds = val
      ? records.map((item) => {
        return item.id;
      })
      : [];

    changeSelectedIds(newSelectedIds);

    const updatedSelection = records.map((item, index) => {
      return { isSelected: val, index, id: item.id, original: item };
    });

    onMultiSelectRows(updatedSelection);

    // Trigger onSelectionChange event
    if (isDefined(onSelectionChange)) {
      const selectedItems = val ? records : [];
      const selectedIndices = val ? records.map((_, index) => index) : [];
      onSelectionChange(selectedItems, selectedIndices);
    }
  };

  const previousIds = usePrevious(selectedIds);

  useEffect(() => {
    if (!(previousIds?.length === 0 && selectedIds.length === 0) && typeof onSelectedIdsChanged === 'function') {
      onSelectedIdsChanged(selectedIds);
    }
    // TODO V1: move to events
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIds]);

  useEffect(() => {
    if (!(isFetchingTableData === true) && records.length && isDefined(props.onFetchDataSuccess)) props.onFetchDataSuccess();
    // TODO V1: move to events
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFetchingTableData]);

  const { getEntityFormIdAsync, getFormAsync } = useConfigurationItemsLoader();

  const getFormIdFromExpression = (item: ITableRowData): FormFullName | undefined => {
    if (!isNotNullOrWhiteSpace(formIdExpression)) return undefined;

    // `data` on the application context is the host form's data, which is empty when the DataList
    // is the page content - expose the row under `data` so per-row expressions work, matching the
    // context shape used by DataTable and the DataList designer component. `item` is kept for
    // backwards compatibility with existing expressions.
    return executeScriptSync(formIdExpression, { ...allData, item, data: item });
  };

  const { formInfoBlockVisible } = useAppConfigurator();

  const persistedFormProps = entityFormInfo.current?.formConfiguration;

  const persistedCreateFormProps = createFormInfo.current?.formConfiguration;

  const fcContainerStyles = useFormComponentStyles({ ...(props.container ?? {}) });

  const isReady = (forms: EntityForm[]): void => {
    // Check if all forms have finished loading (either successfully or with an error)
    // A form is considered "loaded" when formConfiguration is not undefined
    // (it can be null if there was an error, or a valid object if successful)
    const allFormsProcessed = forms.every((x) => x.formConfiguration !== undefined);

    if (allFormsProcessed) {
      updateRows();
      updateContent();
    }
  };

  const isValidFormId = (formId: FormIdentifier): boolean => {
    if (!Boolean(formId)) return false;

    // If it's a string, it should not be empty
    if (typeof formId === 'string') {
      const isValid = formId.trim().length > 0;
      if (!isValid) {
        console.warn('Invalid formId: empty string');
      }
      return isValid;
    }

    // If it's an object (FormFullName), it should have both name and module
    if (typeof formId === 'object') {
      const hasName = !isNullOrWhiteSpace(formId.name);
      const hasModule = !isNullOrWhiteSpace(formId.module);
      const isValid = hasName && hasModule;

      if (!isValid) {
        console.warn('Invalid formId object:', {
          name: formId.name,
          module: formId.module,
          hasName,
          hasModule,
        });
      }

      return isValid;
    }

    return false;
  };

  const getEntityForm = (entityType: string | IEntityTypeIdentifier, fId: FormIdentifier | undefined, fType: string | undefined, entityFormInfo: RefObject<EntityForm | undefined>): boolean => {
    let entityForm = entityForms.current.find((x) => x.formType === fType && isEntityTypeIdEqual(x.entityType, entityType));
    if (!isDefined(entityForm)) {
      entityForm = {
        entityType: typeof entityType === 'string' ? entityType : { ...entityType },
        formId: fId,
        formConfiguration: undefined, // undefined means "not yet loaded", null means "failed to load"
        formType: fType,
      };
      entityForms.current.push(entityForm);
      if (!isDefined(entityFormInfo.current))
        entityFormInfo.current = entityForm;
    } else
      return entityForm.formConfiguration !== undefined; // Return true if already processed (either loaded or failed)

    if (isDefined(entityForm.formId) && isValidFormId(entityForm.formId)) {
      getFormAsync({ formId: entityForm.formId, skipCache: false })
        .then((response) => {
          entityForm.formConfiguration = response;
          isReady(entityForms.current);
        })
        .catch((error) => {
          if (error instanceof ConfigurationLoadingError) {
            console.error('Configuration loading error:', error.message, error.details);
          } else {
            console.error('Failed to load form configuration:', error);
          }
          // Set formConfiguration to null so it shows the "Form Not Found" placeholder
          entityForm.formConfiguration = null;
          isReady(entityForms.current);
        });
    } else if (isDefined(entityForm.formId) && !isValidFormId(entityForm.formId)) {
      // FormId exists but is invalid - don't attempt to fetch
      console.warn('Invalid formId provided to DataList:', entityForm.formId);
      entityForm.formConfiguration = null;
      isReady(entityForms.current);
    } else {
      const entityTypeKey = getEntityTypeName(entityForm.entityType) ?? '';
      const cacheKey = `${entityTypeKey}_${fType ?? ''}`;
      const f = loadedFormId.current[cacheKey] ?? getEntityFormIdAsync(entityForm.entityType, fType ?? "");

      f.then((e) =>
        getFormAsync({ formId: e, skipCache: false })
          .then((response) => {
            entityForm.formId = e;
            entityForm.formConfiguration = response;
            isReady(entityForms.current);
          })
          .catch((error) => {
            if (error instanceof ConfigurationLoadingError) {
              console.error('Configuration loading error:', error.message, error.details);
            } else {
              console.error('Failed to load form configuration:', error);
            }
            // Set formConfiguration to null so it shows the "Form Not Found" placeholder
            entityForm.formConfiguration = null;
            isReady(entityForms.current);
          }),
      ).catch((error) => {
        if (error instanceof ConfigurationLoadingError) {
          console.error('Configuration loading error (form ID):', error.message, error.details);
        } else {
          console.error('Failed to get form ID:', error);
        }
        // Set formConfiguration to null so it shows the "Form Not Found" placeholder
        entityForm.formConfiguration = null;
        isReady(entityForms.current);
      });

      loadedFormId.current[`${entityForm.entityType}_${fType}`] = f;
    };
    return false;
  };

  useDeepCompareEffect(() => {
    let isReady = true;

    let fId = createFormId;
    let formEntityType: string | IEntityTypeIdentifier = '$createFormName$';
    let fType: string | undefined = undefined;
    if (formSelectionMode === 'view') {
      fId = undefined;
      formEntityType = entityType ?? '$createFormName$';
      fType = !!isNotNullOrWhiteSpace(createFormType) ? createFormType : undefined;
    }
    if (isDefined(fId) || isDefined(fType))
      isReady = getEntityForm(formEntityType, fId, fType, createFormInfo) && isReady;

    records.forEach((item) => {
      let fId: FormIdentifier | undefined = undefined;
      let formEntityType: string | IEntityTypeIdentifier | undefined = undefined;
      let fType: string | undefined = undefined;
      if (formSelectionMode === 'name') {
        formEntityType = '$formName$';
        fId = formId;
      }
      if (formSelectionMode === 'view') {
        fType = !!isNotNullOrWhiteSpace(formType) ? formType : undefined;
        formEntityType = entityType ?? getClassNameOrUndefined(item);
      }
      if (formSelectionMode === 'expression') {
        fId = getFormIdFromExpression(item);
        // Use the form ID itself as the entity type to ensure unique caching per form
        formEntityType = isDefined(fId) ? configurableItemIdentifierToString(fId) : '$expressionForm$';
      }
      if (isDefined(formEntityType) && (isDefined(fId) || isDefined(fType)))
        isReady = getEntityForm(formEntityType, fId, fType, entityFormInfo) && isReady;
    });

    // we don't need to wait form requests if all form is ready
    if (isReady) {
      updateRows();
      updateContent();
    }
  }, [records, formId, formType, createFormId, createFormType, entityType, formSelectionMode, showEditIcons, canEditInline, canDeleteInline, noDataIcon, noDataSecondaryText, noDataText, style, groupStyle, orientation]);

  const renderSubForm = (item: ITableRowData, index: number): ReactNode => {
    // Note: keep these `undefined` (not `null`) so they match the values used when the entity form is
    // registered above; the lookup below compares `x.formType === fType`, and `undefined === null` is false.
    let formEntityType: string | IEntityTypeIdentifier | undefined = undefined;
    let fType: string | undefined = undefined;
    if (formSelectionMode === 'name') {
      formEntityType = '$formName$';
    }
    if (formSelectionMode === 'view') {
      formEntityType = entityType ?? getClassNameOrUndefined(item);
      fType = formType;
    }
    if (formSelectionMode === 'expression') {
      const expressionFormId = getFormIdFromExpression(item);
      formEntityType = isDefined(expressionFormId) ? configurableItemIdentifierToString(expressionFormId) : '$expressionForm$';
    }

    const entityForm = entityForms.current.find((x) => isDefined(formEntityType) && isEntityTypeIdEqual(x.entityType, formEntityType) && x.formType === fType);

    if (!isDefined(entityForm) || !isDefined(entityForm.formConfiguration?.markup)) {
      const isDesignMode = allData.form?.formMode === 'designer';

      // In runtime mode, don't render anything if form is not configured
      if (!isDesignMode) {
        return null;
      }

      // In designer mode, show placeholder matching DataListPlaceholder style
      // Validation errors are now handled by validateModel and useComponentValidation at the component level
      // This placeholder is shown for items when the form is not configured
      return (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            padding: '12px 16px',
            backgroundColor: theme.colorBgContainer,
            borderTop: `1px solid ${theme.colorBorder}`,
            borderBottom: `1px solid ${theme.colorBorder}`,
          }}
        >
          {/* Icon placeholder */}
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              backgroundColor: theme.colorFillSecondary,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              fontSize: '18px',
              color: theme.colorTextQuaternary,
            }}
          >
            👤
          </div>
          {/* Text content */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontWeight: 500,
                fontSize: '14px',
                color: theme.colorTextSecondary,
                marginBottom: '4px',
              }}
            >
              Heading
            </div>
            <div
              style={{
                fontSize: '12px',
                color: theme.colorTextTertiary,
              }}
            >
              Subtext
            </div>
          </div>
        </div>
      );
    }

    const dblClick = (e: React.MouseEvent<HTMLDivElement>): boolean => {
      if (isInteractiveTarget(e.target)) return false;
      if (isDefined(props.dblClickActionConfiguration)) {
        // TODO: implement generic context collector
        const evaluationContext = {
          ...allData,
          selectedRow: item,
          ...dynamicContext,
        };
        void executeAction({
          actionConfiguration: props.dblClickActionConfiguration,
          argumentsEvaluationContext: evaluationContext,
        });
      } else console.error('Action is not configured');
      return false;
    };

    const attributes: EntityFormAttribute = {
      'data-sha-datalist-item-type': 'subForm',
    };
    if (isDefined(shaForm.form)) {
      if (!isNullOrWhiteSpace(shaForm.form.id))
        attributes['data-sha-parent-form-id'] = shaForm.form.id;
      if (!isNullOrWhiteSpace(shaForm.form.module) && !isNullOrWhiteSpace(shaForm.form.name))
        attributes['data-sha-parent-form-name'] = `${shaForm.form.module}/${shaForm.form.name}`;
    }
    if (!isNullOrWhiteSpace(entityForm.formConfiguration.id))
      attributes['data-sha-form-id'] = entityForm.formConfiguration.id;

    if (isFormFullName(entityForm.formId))
      attributes['data-sha-form-name'] = `${entityForm.formId.module}/${entityForm.formId.name}`;

    return (
      <AttributeDecorator attributes={attributes}>
        <div onDoubleClick={dblClick} style={{ width: '100%' }}>
          <DataListItemRenderer
            isNewObject={false}
            markup={entityForm.formConfiguration.markup}
            formSettings={entityForm.formConfiguration.settings ?? DEFAULT_FORM_SETTINGS}
            data={item}
            listId={id}
            listName="Data List"
            itemIndex={index}
            itemId={item['id']}
            allowEdit={showEditIcons && canEditInline}
            allowDelete={canDeleteInline}
            updater={isDefined(updateAction) ? (rowData) => updateAction(index, rowData) : undefined}
            deleter={isDefined(deleteAction) ? () => deleteAction(index, item) : undefined}
            allowChangeEditMode={inlineEditMode === 'one-by-one'}
            editMode={canEditInline && inlineEditMode === 'all-at-once' ? 'update' : 'read'}
            autoSave={inlineSaveMode === 'auto'}
          />
        </div>
      </AttributeDecorator>
    );
  };

  const isGroup = (item: RowOrGroup): item is RowsGroup => {
    return isDefined(item) && Array.isArray((item as RowsGroup).$childs);
  };

  const groups = useDeepCompareMemo(() => {
    if (isDefined(grouping) && grouping.length > 0) {
      const groupLevels: GroupLevels = grouping.map<GroupLevelInfo>((g, index) => ({
        currentGroup: undefined,
        propertyName: g.propertyName,
        index: index,
        propertyPath: g.propertyName.split('.'),
      }));

      const result: RowsGroup[] = [];
      records.forEach((row, rowIndex) => {
        let parent: RowOrGroup[] = result;
        let differenceFound = false;
        groupLevels.forEach((g, index) => {
          const groupValue = getNestedPropertyValueByPath(row, g.propertyPath);

          if (!isDefined(g.currentGroup) || !isEqual(g.currentGroup.value, groupValue) || differenceFound) {
            g.currentGroup = {
              index: index,
              value: groupValue,
              $childs: [],
            };
            parent.push(g.currentGroup);
            differenceFound = true;
          }
          parent = g.currentGroup.$childs;
        });
        parent.push({ index: rowIndex, row } as GrouppedRow);
      });
      return result;
    }

    return null;
  }, [records, grouping, groupingMetadata]);

  const renderGroupTitle = (value: unknown, propertyName: string, style: React.CSSProperties): ReactElement => {
    if (!Boolean(value) && value !== false) {
      if (isDefined(style))
        return <Typography.Text style={style}>(empty)</Typography.Text>;
      else
        return <Typography.Text type="secondary">(empty)</Typography.Text>;
    }
    const propertyMeta = groupingMetadata.find((p) => toCamelCase(p.path) === propertyName);
    return <Typography.Text style={style}><ValueRenderer value={value} meta={propertyMeta} /></Typography.Text>;
  };

  const getGroupKey = (group: RowsGroup): string => `group-${group.index}-${String(group.value)}`;

  const renderGroup = (group: RowsGroup): React.ReactElement => {
    if (!isDefined(grouping))
      throw new Error('Grouping is not defined');

    const groupInfo = grouping[group.index];
    const title = isDefined(groupInfo)
      ? renderGroupTitle(group.value, groupInfo.propertyName, computedGroupStyle)
      : "unknown group";
    return (
      <Collapse
        key={getGroupKey(group)}
        defaultActiveKey={collapseByDefault === true ? [] : ['1']}
        expandIconPlacement="start"
        className={`sha-group-level-${group.index}`}
        {...(collapsible === true ? {} : { collapsible: 'disabled' })}
        style={computedGroupStyle}
      >
        <Collapse.Panel header={<span style={computedGroupStyle}>{title}</span>} key="1" style={computedGroupStyle}>
          {group.$childs.map((child) => {
            return isGroup(child)
              ? renderGroup(child)
              : renderRow(child.row, child.index);
          })}
        </Collapse.Panel>
      </Collapse>
    );
  };


  const renderRow = (item: ITableRowData, index: number): ReactElement => {
    const stylesAsCSS = style as CSSProperties;

    const hasBorder = (): boolean => {
      const borderProps: (keyof CSSProperties)[] = ['border', 'borderWidth', 'borderTop', 'borderBottom', 'borderLeft', 'borderRight'];
      return borderProps.some((prop) => {
        const value = stylesAsCSS[prop];
        return isDefined(value) && value !== 'none' && value !== '0' && value !== '0px';
      });
    };

    // Read the same state the toggle in `onSelectRowLocal` writes, per mode. The previous version
    // gated both branches on `selectedRow`, which is only ever set in single mode - in multiple mode
    // it left every checkbox permanently unchecked while `selectedIds` tracked the selection
    // correctly underneath, so rows never appeared to tick but Select All still reacted to them.
    const selected = selectionMode === 'multiple'
      ? selectedIds.includes(item.id)
      : isDefined(selectedRow) && isSameRow(selectedRow.id, selectedRow.index, item.id, index);

    const isSelectable = selectionMode === 'single' || selectionMode === 'multiple';


    const itemStyles: CSSProperties = {
      ...(stylesAsCSS),
      ...(orientation === 'horizontal' && { flexShrink: 0 }),
      ...((orientation === 'wrap' && showBorder === true && !hasBorder()) ? ({
        border: '1px solid #d3d3d3',
        borderRadius: '8px',
      }) : {}),
    };

    // the gap margin sits on the wrapper, outside the selection highlight - on the inner
    // item it becomes a band of highlighted background above the card when selected
    const gapMargin = orientation !== 'wrap'
      ? { marginTop: gap !== undefined ? (typeof gap === 'number' ? `${gap}px` : gap) : '0px' }
      : undefined;

    const wrapperStyle: CSSProperties =
      orientation === 'horizontal'
        ? { flex: '0 0 auto', width: itemWidth, overflow: 'visible', ...gapMargin }
        : orientation === 'wrap'
          ? { flex: `0 0 ${itemWidth}`, width: itemWidth, overflow: 'visible' }
          : { flex: '0 0 100%', overflow: 'visible', ...gapMargin };

    return (
      <div key={`row-${item.id}`} style={wrapperStyle}>
        <ConditionalWrap
          condition={isSelectable}
          wrap={(children) => (
            <div className={classNames(styles.shaDatalistComponentItemCheckbox, { selected })}>
              {selectionMode === 'single'
                ? (

                  // TODO: Remove radio and revert to datalist item click selection. (JB)
                  <Radio
                    checked={selected}
                    onClick={() => {
                      onSelectRowLocal(index, item);
                    }}
                  />
                )
                : (
                  <Checkbox
                    checked={selected}
                    onChange={() => {
                      onSelectRowLocal(index, item);
                    }}
                  />
                )}
              {children}
            </div>
          )}
        >
          <div
            className={classNames(
              orientation === 'wrap' ? styles.shaDatalistCard : styles.shaDatalistComponentItem,
              { selected },
            )}
            onClick={(e) => {
              // Skip selection/click events when interacting with form fields (dropdown, picker, etc.)
              // or content rendered in portals — otherwise inline-editing clicks toggle row selection.
              // Just bail out: the row is no longer nested in the control's <label>, so there is no
              // default action to cancel and nested controls keep working normally.
              if (isInteractiveTarget(e.target)) return;

              // The control is a sibling now, so clicking the row body no longer activates it via the
              // label - drive the selection explicitly to keep the whole row clickable.
              if (isSelectable) {
                onSelectRowLocal(index, item);
              }
              if (isDefined(onListItemClick)) {
                onListItemClick(index, item);
              }
            }}
            onDoubleClick={(e) => {
              if (isInteractiveTarget(e.target)) {
                e.stopPropagation();
              }
            }}
            onMouseEnter={() => {
              // Trigger onListItemHover event
              if (isDefined(onListItemHover)) {
                onListItemHover(index, item);
              }
            }}
            style={{ ...itemStyles, width: orientation === 'wrap' ? '100%' : itemStyles.width, overflow: 'auto' }}
          >
            {rows.current.length > index ? rows.current[index] : null}
          </div>
        </ConditionalWrap>
      </div>
    );
  };

  const onCreateClick = (): void => {
    if (canAddInline)
      setCreateModalOpen(true);
  };

  if (isDefined(actionRef))
    actionRef.current = { ...actionRef.current, addNewItem: onCreateClick };

  type MomentType = typeof moment;
  type NewListItemInitExecuter = (form: IFormApi | undefined, contexts: IDataContextsData | object, globalState: IAnyObject | undefined, http: HttpClientApi, moment: MomentType) => ITableRowData;
  const onNewListItemInitializeExecuter = useMemo<NewListItemInitExecuter | undefined>(() => {
    return isNotNullOrWhiteSpace(props.onNewListItemInitialize)
      ? new Function('form, contexts, globalState, contexts, http, moment', props.onNewListItemInitialize) as NewListItemInitExecuter
      : undefined;
  }, [props.onNewListItemInitialize]);

  const onNewListItemInitialize = useMemo<NewItemInitializer<ITableRowData>>(() => {
    return () => Promise.resolve(
      isDefined(onNewListItemInitializeExecuter)
        ? onNewListItemInitializeExecuter(allData.form, allData.contexts ?? {}, allData.globalState, allData.http, moment)
        : {} as ITableRowData,
    );
  }, [onNewListItemInitializeExecuter, allData.form, allData.contexts, allData.globalState, allData.http]);

  const updateRows = (): void => {
    rows.current = records.map((item, index) => renderSubForm(item, index));
  };

  const updateContent = (): void => {
    setContent(isDefined(groups)
      ? groups.map((item) => renderGroup(item))
      : records.map((item, index) => renderRow(item, index)),
    );
  };


  const rawItemWidth = (style as CSSProperties | undefined)?.width ?? props.container?.dimensions?.width;
  const isFixedWidth = (val: unknown): boolean => {
    if (val === undefined || val === null || val === '') return false;
    if (typeof val === 'number') return true;
    const s = String(val).trim().toLowerCase();
    return s !== 'auto' && s !== 'unset' && s !== 'inherit' && s !== 'initial' && s !== 'none';
  };
  const itemWidth = isFixedWidth(rawItemWidth)
    ? (typeof rawItemWidth === 'number' ? `${rawItemWidth}px` : rawItemWidth)
    : '300px';

  const getContainerStyles = (): CSSProperties => {
    const containerStyles: CSSProperties = {
      gap: gap !== undefined ? (typeof gap === 'number' ? `${gap}px` : gap) : '0px',
      ...fcContainerStyles.jsStyle,
      ...fcContainerStyles.stylingBoxAsCSS,
      ...fcContainerStyles.dimensionsStyles,
    };

    switch (orientation) {
      case 'horizontal':
        return {
          ...containerStyles,
          display: 'flex',
          gridAutoFlow: 'row',
          gridAutoColumns: 'max-content',
          alignItems: 'start',
        };

      case 'wrap':
        return {
          ...containerStyles,
          width: '100%',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-start',
        };

      case 'vertical':
      default:
        return {
          ...containerStyles,
          width: '100%',
          display: 'grid',
          gridTemplateColumns: '1fr',
          alignItems: 'stretch',
        };
    }
  };

  return (
    <div className={classNames(styles.shaDatalistComponent, { horizontal: orientation === 'horizontal' })}>
      {createModalOpen && isDefined(persistedCreateFormProps) && (
        <DataListItemCreateModal<ITableRowData>
          formInfo={formDtop2PersistedFormProps(persistedCreateFormProps)}
          markup={persistedCreateFormProps.markup ?? []}
          formSettings={persistedCreateFormProps.settings ?? DEFAULT_FORM_SETTINGS}
          creater={createAction}
          onToggle={(isOpen) => setCreateModalOpen(isOpen)}
          data={onNewListItemInitialize}
          width={props.modalWidth}
        />
      )}
      <div>
        <Show when={selectionMode === 'multiple'}>
          <Checkbox
            onChange={(e) => {
              onSelectAllRowsLocal(e.target.checked);
            }}
            checked={selectedRows.length === records.length && records.length > 0}
            indeterminate={selectedRows.length !== records.length && selectedRows.length > 0}
          >
            Select All
          </Checkbox>
          <Divider />
        </Show>
        <Show when={canAddInline}>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={onCreateClick}
            style={{ marginLeft: '2px' }}
          >
            Add New Item
          </Button>
        </Show>
      </div>
      <FormInfo visible={formInfoBlockVisible} formProps={{ ...(persistedFormProps as IPersistedFormProps) }}>
        <ShaSpin spinning={isFetchingTableData} tip={isFetchingTableData === true ? 'Loading...' : 'Submitting...'}>
          <div
            key="spin_key"
            style={getContainerStyles()}
            className={classNames(styles.shaDatalistComponentBody, {
              loading: isFetchingTableData === true ? (records.length === 0) : isFetchingTableData,
              horizontal: orientation === 'horizontal',
              wrap: orientation === 'wrap',
              vertical: orientation === 'vertical',
            })}
          >
            <Show when={records.length === 0}>
              <EmptyState
                noDataIcon={noDataIcon}
                noDataSecondaryText={noDataSecondaryText}
                noDataText={noDataText}
              />
            </Show>

            <Show when={records.length > 0}>
              {content}
            </Show>
          </div>
        </ShaSpin>
      </FormInfo>
    </div>
  );
};
