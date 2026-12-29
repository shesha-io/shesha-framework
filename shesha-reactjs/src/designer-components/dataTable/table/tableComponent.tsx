/* eslint @typescript-eslint/strict-boolean-expressions: "error" */
import { getSettings } from './tableSettings';
import { IConfigurableColumnsProps, IDataColumnsProps, isActionColumnProps, isDataColumn } from '@/providers/datatableColumnsConfigurator/models';
import { ITableComponentProps, TableComponentDefinition } from './models';
import { migrateCustomFunctions, migrateHiddenToVisible, migratePropertyName } from '@/designer-components/_common-migrations/migrateSettings';
import { migrateNavigateAction } from '@/designer-components/_common-migrations/migrate-navigate-action';
import { migrateV0toV1 } from './migrations/migrate-v1';
import { migrateV1toV2 } from './migrations/migrate-v2';
import { migrateV12toV13 } from './migrations/migrate-v13';
import { migrateV15toV16 } from './migrations/migrate-v16';
import { migrateV17toV18 } from './migrations/migrate-v18';
import { migrateV18toV19 } from './migrations/migrate-v19';
import { migrateV24toV25 } from './migrations/migrate-v25';
import { migrateV25toV26 } from './migrations/migrate-v26';
import { migrateVisibility } from '@/designer-components/_common-migrations/migrateVisibility';
import { SheshaActionOwners } from '@/providers/configurableActionsDispatcher/models';
import { TableOutlined } from '@ant-design/icons';
import { migrateFormApi } from '@/designer-components/_common-migrations/migrateFormApi1';
import { isPropertySettings } from '@/designer-components/_settings/utils/utils';
import { migratePrevStyles } from '@/designer-components/_common-migrations/migrateStyles';
import { calculateDefaultColumns, defaultStyles, flattenConfiguredColumns, getTableDefaults, getTableSettingsDefaults } from './utils';
import { IDimensionsValue } from '@/designer-components/_settings/utils/dimensions/interfaces';
import { isNonEmptyArray } from '@/utils/array';
import { safeGetProperty } from '@/utils/object';
import { isDefined } from '@/utils/nullables';
import { IConfigurableActionConfiguration, MetadataProvider, useMetadataDispatcher } from '@/providers';
import { migratePermissionsToVisiblePermissions } from '@/designer-components/_common-migrations/migratePermissionsToVisiblePermissions';
import { getFullSizeWrapperDesignerStyle } from '@/components/formDesigner/utils/stylingUtils';
import { TableControl } from './tableControl';
import { TableContext } from '../tableContext/tableContext';
import { migrateDataContextToControl } from '@/designer-components/_common-migrations/migrateDataContextToDatatable';
import { getClosestComponent } from '@/providers/form/utils';
import { ITableContextBaseProps } from '../tableContext/models';
import { App } from 'antd';
import { DataTypes, IModelMetadata } from '@/interfaces';
import { isEntityTypeIdEmpty } from '@/providers/metadataDispatcher/entities/utils';
import { useDeepCompareEffect } from '@/hooks/useDeepCompareEffect';
import { isEqual } from 'lodash';
import { ModalFunc } from 'antd/lib/modal/confirm';

export const ROW_EVENT_ACTION_PROPERTIES = [
  'onRowClick', 'onRowDoubleClick', 'onRowHover', 'onRowSelect', 'onSelectionChange',
  'onRowSaveSuccessAction', 'onRowDeleteSuccessAction', 'dblClickActionConfiguration',
];

const TableComponent: TableComponentDefinition = {
  type: 'datatable',
  themeGroup: 'standard',
  isInput: true,
  isOutput: true,
  name: 'Data Table',
  showInThemeEditor: true,
  allowInherit: true,
  icon: <TableOutlined />,
  initializePropertiesOnChange: (prevModel, newModel) => Promise.resolve(
    (JSON.stringify(prevModel.entityType) !== JSON.stringify(newModel.entityType)) ? { entityType: prevModel.entityType } : undefined,
  ),
  InitializeComponent: ({ model, designer }) => {
    const { modal, message } = App.useApp();
    const metadataDispatcher = useMetadataDispatcher();

    const { id, entityType, items } = model;
    useDeepCompareEffect(() => {
      let active = true;
      let initializeModalInstance: ReturnType<ModalFunc> | undefined;

      const isCurrent = (): boolean => {
        const current = designer.state.formFlatMarkup.allComponents[id] as ITableComponentProps | undefined;
        return active && isDefined(current) && isEqual(current.entityType, entityType);
      };

      const configure = async (metadata: IModelMetadata): Promise<void> => {
        const defaultColumns = await calculateDefaultColumns(metadata);
        if (isCurrent() && defaultColumns.length > 0) {
          await designer.updateComponent<ITableComponentProps>({
            componentId: id,
            updater: (current) => active && isEqual(current.entityType, entityType)
              ? { ...current, items: defaultColumns }
              : current,
          });
        }
      };

      const cancel = async (): Promise<void> => {
        if (isCurrent()) {
          await designer.updateComponent<ITableComponentProps>({
            componentId: id,
            updater: (current) => active && isEqual(current.entityType, entityType)
              ? { ...current, initilaizeModel: undefined }
              : current,
          });
        }
      };

      const showError = (): void => {
        if (active) void message.error('Failed to auto configure columns');
      };

      if (isEntityTypeIdEmpty(entityType)) {
        void cancel().catch(showError);
      } else {
        void metadataDispatcher.getMetadata({ modelType: entityType, dataType: DataTypes.entityReference }).then(async (metadata) => {
          if (!isCurrent() || !isDefined(metadata)) return;
          if (!isNonEmptyArray(items)) {
            await configure(metadata);
            return;
          }

          initializeModalInstance = modal.confirm({
            title: 'Initialize Datatable',
            content: 'Do you want to auto configure columns?',
            okText: 'Yes',
            cancelText: 'No',
            okButtonProps: { type: 'primary', danger: true },
            onCancel: cancel,
            onOk: () => configure(metadata).catch((error) => {
              showError();
              throw error;
            }),
          });
        }).catch(showError);
      }

      return () => {
        active = false;
        initializeModalInstance?.destroy();
      };
      // Initialize for entity changes; edits to columns must not reopen the modal.
    }, [id, entityType, metadataDispatcher]);

    return <></>;
  },
  getWrapperStyle: (model) => getFullSizeWrapperDesignerStyle(model),
  useSettingsWrapper: ({ model, children }) => {
    return <MetadataProvider modelType={model.entityType}>{children}</MetadataProvider>;
  },
  Factory: ({ model, form }) => {
    return <TableContext formMode={form.formMode} {...model}><TableControl {...model} /></TableContext>;
  },
  initModel: (model: ITableComponentProps) => {
    return {
      ...model,
      sourceType: 'Entity' as const,
      dataFetchingMode: 'paging' as const,
      defaultPageSize: 10,
      sortMode: 'standard' as const,
      strictSortOrder: 'asc' as const,
      allowReordering: 'no' as const,
      visible: model.visible ?? true,
      items: [],
    };
  },
  getDefaultStyles: () => {
    return {
      rowDimensions: {
        height: 'auto',
        minHeight: 'auto',
        maxHeight: 'auto',
      },
      ...defaultStyles(),
      ...getTableDefaults(),
      ...getTableSettingsDefaults(),
    };
  },
  settingsFormMarkup: getSettings,

  validateModel: (model, addModelError) => {
    // CRITICAL: Validate that table has columns configured
    const hasColumns = isNonEmptyArray(model.items);
    if (!hasColumns) {
      addModelError('items', 'Configure at least one column in the settings panel');
    } else {
      const dataColumns = flattenConfiguredColumns(model.items).filter(isDataColumn);
      const duplicateColumns = dataColumns.filter(function (column, i) {
        return dataColumns.findIndex(function (d) {
          return d.propertyName === column.propertyName;
        }) !== i;
      });
      if (duplicateColumns.length > 0) {
        const duplicateColumnsText = duplicateColumns.map((d) => d.propertyName).join(', ');
        addModelError('items', `Duplicate columns found: "${duplicateColumnsText}"`);
      }
    }

    // Note: DataContext validation is now handled via useComponentValidation hook in the Factory function
  },
  migrator: (m) => m
    .add<ITableComponentProps>(0, (prev) => {
      const items = 'items' in prev && isDefined(prev.items) && Array.isArray(prev.items) ? prev.items as IConfigurableColumnsProps[] : [];
      const prevTyped = prev as ITableComponentProps;
      return {
        ...prevTyped,
        items: items,
        useMultiselect: 'useMultiselect' in prev && typeof (prev.useMultiselect) === 'boolean' ? prev.useMultiselect : false,
        selectionMode: safeGetProperty(prevTyped, 'selectionMode') ?? 'single',
        crud: safeGetProperty(prevTyped, 'crud') ?? false,
        flexibleHeight: safeGetProperty(prevTyped, 'flexibleHeight') ?? false,
        striped: safeGetProperty(prevTyped, 'striped') ?? true,
      } satisfies ITableComponentProps;
    })
    .add<ITableComponentProps>(1, migrateV0toV1)
    .add<ITableComponentProps>(2, migrateV1toV2)
    .add<ITableComponentProps>(3, (prev) => ({
      ...prev,
      canEditInline: 'no',
      inlineEditMode: 'one-by-one',
      inlineSaveMode: 'manual',
      canAddInline: 'no',
      newRowCapturePosition: 'top',
      newRowInsertPosition: 'top',
      canDeleteInline: 'no',
    }))
    .add<ITableComponentProps>(4, (prev) => ({
      ...prev,
      onRowSaveSuccessAction: 'onRowSaveSuccess' in prev && typeof (prev.onRowSaveSuccess) === 'string'
        ? {
          _type: undefined,
          actionOwner: SheshaActionOwners.Common,
          actionName: 'Execute Script',
          actionArguments: {
            expression: prev.onRowSaveSuccess,
          },
          handleFail: false,
          handleSuccess: false,
        } satisfies IConfigurableActionConfiguration
        : undefined,
    }))
    .add<ITableComponentProps>(5, (prev) => migratePropertyName(migrateCustomFunctions(prev)))
    .add<ITableComponentProps>(6, (prev) => {
      const columns = (isDefined(prev.items) ? prev.items : []).map((c) => (c.columnType === 'data' ? { ...c, allowSorting: true } as IDataColumnsProps : c));
      return { ...prev, items: columns };
    })
    .add<ITableComponentProps>(7, (prev) => migrateVisibility(prev))
    .add<ITableComponentProps>(8, (prev) => ({ ...prev, onRowSaveSuccessAction: migrateNavigateAction(prev.onRowSaveSuccessAction) }))
    .add<ITableComponentProps>(9, (prev) => ({
      ...prev,
      items: (isDefined(prev.items) ? prev.items : []).map((item) => {
        return isActionColumnProps(item)
          ? { ...item, actionConfiguration: migrateNavigateAction(item.actionConfiguration) }
          : item;
      }),
    }))
    .add<ITableComponentProps>(10, (prev) => ({
      ...migrateFormApi.properties(prev),
      onNewRowInitialize: migrateFormApi.full(prev.onNewRowInitialize),
      onRowSave: migrateFormApi.full(prev.onRowSave),
    }))
    .add<ITableComponentProps>(11, (prev) => ({
      ...prev,
      noDataText: prev.noDataText ?? 'No Data',
      noDataSecondaryText: prev.noDataSecondaryText ?? 'No data is available for this table',
    }))
    .add<ITableComponentProps>(12, (prev, ctx) => (ctx.isNew === true) ? prev : { ...migratePrevStyles(prev, defaultStyles()) })
    .add<ITableComponentProps>(13, migrateV12toV13)
    .add<ITableComponentProps>(14, (prev, ctx) => (ctx.isNew === true) ? prev : { ...prev, striped: true })
    .add<ITableComponentProps>(15, (prev, ctx) => (ctx.isNew === true) ? prev : { ...prev, striped: prev.striped ?? true })
    .add<ITableComponentProps>(16, (prev, ctx) => (ctx.isNew === true) ? prev : migrateV15toV16(prev, ctx))
    .add<ITableComponentProps>(17, (prev, ctx) => (ctx.isNew === true) ? prev : {
      ...prev,
      rowHeight: prev.rowHeight ?? '40px',
      rowPadding: prev.rowPadding ?? '8px 12px',
      rowBorder: prev.rowBorder ?? '1px solid #f0f0f0',
      headerFontSize: prev.headerFontSize ?? '14px',
      headerFontWeight: prev.headerFontWeight ?? '600',
    })
    .add<ITableComponentProps>(18, migrateV17toV18)
    .add<ITableComponentProps>(19, (prev, ctx) => (ctx.isNew === true) ? prev : migrateV18toV19(prev, ctx))
    .add<ITableComponentProps>(20, (prev) => ({ ...prev, hoverHighlight: prev.hoverHighlight ?? true }))
    .add<ITableComponentProps>(21, (prev, ctx) => (ctx.isNew === true) ? prev : {
      ...prev,
      rowDimensions: prev.rowDimensions ?? { height: 'auto', minHeight: 'auto', maxHeight: 'auto' },
    })
    .add<ITableComponentProps>(22, (prev, ctx) => (ctx.isNew === true) ? prev : {
      ...prev,
      rowAlternateBackgroundColor: prev.rowAlternateBackgroundColor ?? '#f5f5f5',
      headerFontWeight: prev.headerFontWeight ?? '500',
      headerBackgroundColor: prev.headerBackgroundColor ?? '#fafafa',
    })
    .add<ITableComponentProps>(23, (prev, ctx) => (ctx.isNew === true) ? prev : {
      ...prev,
      striped: prev.striped ?? true,
      mobile: { ...prev.mobile, striped: prev.striped ?? true },
      tablet: { ...prev.tablet, striped: prev.striped ?? true },
      desktop: { ...prev.desktop, striped: prev.striped ?? true },
    })
    .add<ITableComponentProps>(24, (prev, ctx) => {
      if (ctx.isNew === true) return prev;
      // Migrate rowStylingBox to individual padding fields
      if (prev.rowStylingBox?.padding) {
        const { padding } = prev.rowStylingBox;
        return {
          ...prev,
          rowPaddingTop: padding.top,
          rowPaddingRight: padding.right,
          rowPaddingBottom: padding.bottom,
          rowPaddingLeft: padding.left,
          mobile: {
            ...prev.mobile,
            rowPaddingTop: padding.top,
            rowPaddingRight: padding.right,
            rowPaddingBottom: padding.bottom,
            rowPaddingLeft: padding.left,
          },
          tablet: {
            ...prev.tablet,
            rowPaddingTop: padding.top,
            rowPaddingRight: padding.right,
            rowPaddingBottom: padding.bottom,
            rowPaddingLeft: padding.left,
          },
          desktop: {
            ...prev.desktop,
            rowPaddingTop: padding.top,
            rowPaddingRight: padding.right,
            rowPaddingBottom: padding.bottom,
            rowPaddingLeft: padding.left,
          },
        };
      }
      return prev;
    })
    .add<ITableComponentProps>(25, (prev, ctx) => (ctx.isNew === true) ? prev : migrateV24toV25(prev, ctx))
    .add<ITableComponentProps>(26, (prev, ctx) => (ctx.isNew === true) ? prev : migrateV25toV26(prev, ctx))
    .add<ITableComponentProps>(27, (prev, ctx) => (ctx.isNew === true) ? prev : {
      ...prev, hoverHighlight: true,
      mobile: { ...prev.mobile, hoverHighlight: true },
      tablet: { ...prev.tablet, hoverHighlight: true },
      desktop: { ...prev.desktop, hoverHighlight: true },
    })
    .add<ITableComponentProps>(28, (prev, ctx) => {
      if (ctx.isNew === true) return prev;
      const updateRowHeight = (dimensions: IDimensionsValue | undefined): IDimensionsValue | undefined => {
        if (dimensions?.height === '40px') {
          return { ...dimensions, height: 'auto' };
        }
        return dimensions;
      };

      return {
        ...prev,
        rowHeight: prev.rowHeight === '40px' ? 'auto' : prev.rowHeight,
        rowDimensions: updateRowHeight(prev.rowDimensions),
        mobile: {
          ...prev.mobile,
          rowHeight: prev.mobile?.rowHeight === '40px' ? 'auto' : prev.mobile?.rowHeight,
          rowDimensions: updateRowHeight(prev.mobile?.rowDimensions),
        },
        tablet: {
          ...prev.tablet,
          rowHeight: prev.tablet?.rowHeight === '40px' ? 'auto' : prev.tablet?.rowHeight,
          rowDimensions: updateRowHeight(prev.tablet?.rowDimensions),
        },
        desktop: {
          ...prev.desktop,
          rowHeight: prev.desktop?.rowHeight === '40px' ? 'auto' : prev.desktop?.rowHeight,
          rowDimensions: updateRowHeight(prev.desktop?.rowDimensions),
        },
      };
    })
    .add<ITableComponentProps>(29, (prev) => ({ ...prev, actionIconSize: prev.actionIconSize ?? '14px' })) // Set default actionIconSize for existing tables
    .add<ITableComponentProps>(30, (prev) => migratePermissionsToVisiblePermissions(migrateHiddenToVisible(prev)))
    .add<ITableComponentProps>(31, (prev) => ({ ...prev, visible: prev.visible ?? true }))
    .add<ITableComponentProps>(32, (prev, context) => {
      const dataContext = getClosestComponent(prev.id, context, 'dataContext');
      if (!isDefined(dataContext)) return prev;
      return migrateDataContextToControl(prev, dataContext as ITableContextBaseProps);
    }),
  actualModelPropertyFilter: (name, value) => {
    // row event actions carry templates like {{selectedRow.id}} that only resolve when the event fires
    if (ROW_EVENT_ACTION_PROPERTIES.includes(name))
      return false;

    // Allow all styling properties through to the settings form
    const allowedStyleProperties = [
      // Old properties (deprecated but kept for backward compatibility)
      'rowHeight', 'rowPadding', 'rowBorder',
      // New structured properties
      'rowDimensions', 'rowStylingBox', 'rowBorderStyle',
      'headerFontSize', 'headerFontWeight',
      'tableSettings', // For nested structure
    ];

    return (name !== 'items' || isPropertySettings(value)) || allowedStyleProperties.includes(name);
  },
  previewConfiguration: {
    sourceType: 'Url',
    items: [
      { columnType: 'data', id: 'col1', propertyName: 'col1', caption: 'Column 1', sortOrder: 0, itemType: 'item', isVisible: true } as IDataColumnsProps,
      { columnType: 'data', id: 'col2', propertyName: 'col2', caption: 'Column 2', sortOrder: 1, itemType: 'item', isVisible: true } as IDataColumnsProps,
    ] as IDataColumnsProps[],
    type: 'datatable',
    id: 'datatable',
  },
};

export default TableComponent;
