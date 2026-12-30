import { IConfigurableFormComponent, SettingsMigrationContext } from '@/interfaces/formDesigner';
import { CollapsibleType } from 'antd/lib/collapse/CollapsePanel';
import { nanoid } from '@/utils/uuid';
import { IChildTableComponentProps } from '../index';
import { migrateFunctionToProp } from '@/designer-components/_common-migrations/migrateSettings';
import { IFlatComponentsStructure, isConfigurableFormComponent } from '@/interfaces';
import { Collapse } from 'antd';
import { ComponentProps } from 'react';
import { isDefined, isNotNullOrWhiteSpace } from '@/utils/nullables';
import { ITableContextComponentProps } from '../../tableContext/models';

type ExpandIconPlacement = ComponentProps<typeof Collapse>['expandIconPlacement'];

interface IPanelContent {
  id: string;
  components?: IConfigurableFormComponent[];
}

interface CustomConfigurableFormComponent extends IConfigurableFormComponent {
  [key: string]: unknown; // support other custom props
}

export interface IPanelComponentProps extends IConfigurableFormComponent {
  collapsedByDefault?: boolean;
  expandIconPosition?: ExpandIconPlacement | 'hide';
  header?: IPanelContent;
  content?: IPanelContent;
  collapsible?: CollapsibleType;
  ghost?: boolean;
  hideWhenEmpty?: boolean;
  className?: string;
}

const getClosestComponent = (flatStructure: IFlatComponentsStructure, id: string, predicate: (component: IConfigurableFormComponent) => boolean): IConfigurableFormComponent | undefined => {
  const current = flatStructure.allComponents[id];
  if (!isDefined(current) || !isConfigurableFormComponent(current))
    return undefined;

  if (predicate(current))
    return current;

  return isNotNullOrWhiteSpace(current.parentId)
    ? getClosestComponent(flatStructure, current.parentId, predicate)
    : undefined;
};

export const migrateToTable = (
  props: IChildTableComponentProps,
  context: SettingsMigrationContext,
): IPanelComponentProps => {
  const { flatStructure } = context;

  const headerComponents: CustomConfigurableFormComponent[] = [];
  const headerId = nanoid();

  if (props.allowQuickSearch === true) {
    headerComponents.push({
      id: nanoid(),
      type: 'datatable.quickSearch',
      componentName: 'quickSearch',
      parentId: headerId,
      version: 1,
    });
  }
  if (props.showPagination !== false /* keep old behaviour*/) {
    headerComponents.push({
      id: nanoid(),
      type: 'datatable.pager',
      componentName: 'pager',
      parentId: headerId,
      version: 2,
    });
  }
  headerComponents.push({
    id: nanoid(),
    type: 'buttonGroup',
    componentName: 'buttons',
    parentId: headerId,
    version: 6,
    isInline: props.isInline,
    items: props.toolbarItems,
  });

  // update flat structure
  const headerComponentIds: string[] = [];
  headerComponents.forEach((component) => {
    headerComponentIds.push(component.id);
    flatStructure.allComponents[component.id] = component;
  });
  flatStructure.componentRelations[headerId] = headerComponentIds;

  const panelContent: IPanelContent = {
    id: nanoid(),
    components: [],
  };
  delete context.flatStructure.componentRelations[context.componentId];
  context.flatStructure.componentRelations[panelContent.id] = [];
  panelContent.components = props.components?.map((x) => {
    const component = context.flatStructure.allComponents[x.id];
    if (isDefined(component))
      component.parentId = panelContent.id;
    const relations = context.flatStructure.componentRelations[panelContent.id];
    if (isDefined(relations))
      relations.push(x.id);
    return { ...x, parentId: panelContent.id };
  }) ?? [];

  const panel: IPanelComponentProps = {
    type: 'collapsiblePanel',
    version: 4,
    id: props.id,
    label: props.title,
    componentName: props.componentName,
    propertyName: props.propertyName,
    header: {
      id: headerId,
      components: headerComponents,
    },
    content: panelContent,
    customVisibility: props.customVisibility,
    className: 'no-content-padding',
  };

  const result = migrateFunctionToProp(panel, 'hidden', 'customVisibility', undefined, true);

  // migrate filter
  const selectedFilter = isNotNullOrWhiteSpace(props.defaultSelectedFilterId)
    ? (props.filters ?? []).find((f) => f.id === props.defaultSelectedFilterId)
    : undefined;
  if (isDefined(selectedFilter) && isDefined(selectedFilter.expression) && isDefined(context.flatStructure)) {
    // search closest datatable context
    const dataTableContext = getClosestComponent(context.flatStructure, props.id, (cmp) => cmp.type === 'datatableContext') as ITableContextComponentProps | undefined;
    if (isDefined(dataTableContext)) {
      dataTableContext.permanentFilter = selectedFilter.expression;
    }
  }

  return result;
};
