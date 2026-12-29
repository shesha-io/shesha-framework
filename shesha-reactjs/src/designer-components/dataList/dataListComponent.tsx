import { UnorderedListOutlined } from "@ant-design/icons";
import { IToolboxComponent } from "@/interfaces";
import { migrateCustomFunctions, migrateHiddenToVisible, migratePropertyName } from '@/designer-components/_common-migrations/migrateSettings';
import { migrateVisibility } from '@/designer-components/_common-migrations/migrateVisibility';
import { IDataListComponentProps } from './model';
import DataListControl from './dataListControl';
import { migrateNavigateAction } from '@/designer-components/_common-migrations/migrate-navigate-action';
import { migrateFormApi } from '../_common-migrations/migrateFormApi1';
import { getSettings } from './settingsForm';
import { defaultStyles } from './utils';
import { migratePrevStyles } from '../_common-migrations/migrateStyles';
import { isConfigurableActionConfiguration } from '@/interfaces/configurableAction';
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';
import { migratePermissionsToVisiblePermissions } from "../_common-migrations/migratePermissionsToVisiblePermissions";
import { AddNewItem } from "./configurableActions";
import { TableContext } from "../dataTable/tableContext/tableContext";
import { getClosestComponent } from "@/providers/form/utils";
import { migrateDataContextToControl } from "../_common-migrations/migrateDataContextToDatatable";
import { ITableContextBaseProps } from "../dataTable/tableContext/models";

const DataListComponent: IToolboxComponent<IDataListComponentProps> = {
  type: 'datalist',
  isInput: true,
  allowInherit: true,
  showInThemeEditor: true,
  themeGroup: 'standard',
  name: 'DataList',
  icon: <UnorderedListOutlined />,
  initModel: (model) => ({
    ...model,
    visible: model.visible ?? true,
    sourceType: 'Entity' as const,
    dataFetchingMode: 'paging' as const,
    defaultPageSize: 10,
    sortMode: 'standard' as const,
    strictSortOrder: 'asc' as const,
    allowReordering: 'no' as const,
    items: [],
  }),
  Factory: ({ model, form }) => {
    if (model.hidden === true) return null;
    return <TableContext formMode={form.formMode} {...model}><DataListControl {...model} /></TableContext>;
  },
  migrator: (m) => m
    .add<IDataListComponentProps>(0, (prev) => ({
      ...prev,
      formSelectionMode: 'name',
      selectionMode: 'single',
    }))
    .add<IDataListComponentProps>(1, (prev) => ({ ...prev, orientation: 'vertical', listItemWidth: 1 }))
    .add<IDataListComponentProps>(2, (prev) => migratePropertyName(migrateCustomFunctions(prev)))
    .add<IDataListComponentProps>(3, (prev) => migrateVisibility(prev))
    .add<IDataListComponentProps>(4, (prev) => ({ ...prev, collapsible: true }))
    .add<IDataListComponentProps>(5, (prev) => {
      return {
        ...prev,
        canAddInline: 'no',
        canEditInline: 'no',
        canDeleteInline: 'no',
        inlineEditMode: 'one-by-one',
        inlineSaveMode: 'manual',
        dblClickActionConfiguration: "actionConfiguration" in prev && isConfigurableActionConfiguration(prev.actionConfiguration) ? prev.actionConfiguration : undefined,
        showEditIcons: true,
      };
    })
    .add<IDataListComponentProps>(6, (prev) => ({ ...prev, dblClickActionConfiguration: migrateNavigateAction(prev.dblClickActionConfiguration) }))
    .add<IDataListComponentProps>(7, (prev: IDataListComponentProps) => ({
      ...migrateFormApi.properties(prev),
      onNewListItemInitialize: migrateFormApi.full(prev.onNewListItemInitialize),
      onListItemSave: migrateFormApi.full(prev.onListItemSave),
    }))
    .add<IDataListComponentProps>(8, (prev, ctx) => ctx.isNew === true ? prev : ({ ...migratePrevStyles(prev, defaultStyles()) }))
    .add<IDataListComponentProps>(9, (prev, ctx) => ctx.isNew === true ? prev : ({
      ...prev,
      desktop: {
        ...prev.desktop,
        gap: prev.cardSpacing,
        dimensions: {
          ...prev.desktop?.dimensions,
          minWidth: prev.cardMinWidth,
          maxWidth: prev.cardMaxWidth,
          width: prev.customWidth,
          height: prev.cardHeight,
        },
      },
    }))
    .add<IDataListComponentProps>(10, (prev, ctx) => {
      if (ctx.isNew === true) return prev;

      const cardSpacing = isNullOrWhiteSpace(prev.cardSpacing) ? '0px' : prev.cardSpacing;
      const parsedGap = parseInt(cardSpacing.replace('px', ''), 10);
      const gap = isNaN(parsedGap) ? 0 : parsedGap;

      return {
        ...prev,
        orientation: prev.orientation,
        desktop: {
          ...prev.desktop,
          gap: gap,
          orientation: prev.orientation,
          dimensions: {
            minWidth: prev.cardMinWidth ?? 'auto',
            maxWidth: prev.cardMaxWidth ?? 'auto',
            width: prev.customWidth ?? prev.cardMaxWidth ?? 'auto',
            height: prev.cardHeight ?? 'auto',
            minHeight: 'auto',
            maxHeight: 'auto',
          },
        },
      };
    })
    .add<IDataListComponentProps>(11, (prev) => ({ ...prev, showEditIcons: true }))
    .add<IDataListComponentProps>(12, (prev) => migratePermissionsToVisiblePermissions(migrateHiddenToVisible(prev)))
    .add<IDataListComponentProps>(13, (prev, context) => {
      const dataContext = getClosestComponent(prev.id, context, 'dataContext');
      if (!isDefined(dataContext)) return prev;
      return migrateDataContextToControl(prev, dataContext as ITableContextBaseProps);
    }),
  settingsFormMarkup: getSettings,
  validateModel: (model, addModelError) => {
    if (model.formSelectionMode === "name") {
      if (!isDefined(model.formId)) {
        addModelError('formId', 'This Data List has no form selected.\nSelecting a Form tells the Data List what data structure it should use when rendering items.');
      } else if (typeof model.formId === 'string' && model.formId.trim() === '') {
        addModelError('formId', 'This Data List has an invalid form selected (empty form name).\nPlease select a valid form.');
      } else if (typeof model.formId === 'object' && (!model.formId.name || model.formId.name.trim() === '')) {
        addModelError('formId', 'This Data List has an invalid form selected (empty form name).\nPlease select a valid form.');
      }
    }

    if (model.formSelectionMode === "view" && (isNullOrWhiteSpace(model.formType))) {
      addModelError('formType', 'This Data List has no form type specified.\nSelecting a Form Type tells the Data List what data structure it should use when rendering items.');
    }

    if (model.formSelectionMode === "expression" && (isNullOrWhiteSpace(model.formIdExpression))) {
      addModelError('formIdExpression', 'This Data List has no form identifier expression configured.\nConfiguring an expression tells the Data List how to dynamically determine which form to use.');
    }
  },
  actions: [AddNewItem],
};

export default DataListComponent;
