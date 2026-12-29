import { ITableContextComponentProps } from "@/designer-components/dataTable/tableContext/models";
import { IConfigurableFormComponent, IFlatComponentsStructure, isConfigurableFormComponent } from "@/providers";
import { IConfigurableActionConfiguration, isConfigurableActionConfiguration } from "@/interfaces/configurableAction";
import { isNullOrWhiteSpace } from "@/utils/nullables";
import { escapeRegExp, toCamelCase } from "@/utils/string";

const TABLE_COMPONENT_TYPE = 'datatable';
const LIST_COMPONENT_TYPE = 'datalist';

export const findFirstNestedTableComponent = (flatStructure: IFlatComponentsStructure, ownerId: string): IConfigurableFormComponent | undefined => {
  const { allComponents, componentRelations, parents } = flatStructure;

  // Raw containers (e.g. tab panes) are recorded in `parents` but are not listed in
  // `componentRelations` of their parent - index those links so the search can
  // descend through them (dataContext → tabs → tab pane → datatable).
  const rawChildren = new Map<string, string[]>();
  Object.entries(parents).forEach(([childId, parentId]) => {
    if (isNullOrWhiteSpace(parentId) || componentRelations[parentId]?.includes(childId) === true)
      return;
    const list = rawChildren.get(parentId);
    if (list)
      list.push(childId);
    else
      rawChildren.set(parentId, [childId]);
  });

  const findOfType = (type: string): IConfigurableFormComponent | undefined => {
    const visited = new Set<string>();
    const visit = (parentId: string): IConfigurableFormComponent | undefined => {
      if (visited.has(parentId))
        return undefined;
      visited.add(parentId);

      const childIds = [...(componentRelations[parentId] ?? []), ...(rawChildren.get(parentId) ?? [])];
      for (const childId of childIds) {
        const child = allComponents[childId];
        if (isConfigurableFormComponent(child) && child.type === type)
          return child;
        // a nested dataContext has its own data scope - its tables don't belong to this context
        if (isConfigurableFormComponent(child) && child.type === 'dataContext')
          continue;
        const nested = visit(childId);
        if (nested)
          return nested;
      }
      return undefined;
    };

    return visit(ownerId);
  };

  // Same selection rule as migrateDataContextToDatasetId: prefer a datatable,
  // fall back to a datalist, so scripts/action owners and companion controls
  // target the same dataset.
  return findOfType(TABLE_COMPONENT_TYPE) ?? findOfType(LIST_COMPONENT_TYPE);
};

export const collectActionConfigurations = (value: unknown, ownerId: string, result: IConfigurableActionConfiguration[]): void => {
  if (Array.isArray(value)) {
    value.forEach((item) => collectActionConfigurations(item, ownerId, result));
    return;
  }

  if (value === null || typeof value !== 'object')
    return;

  if (isConfigurableActionConfiguration(value) && value.actionOwner === ownerId)
    result.push(value);

  for (const key of Object.keys(value)) {
    collectActionConfigurations((value as Record<string, unknown>)[key], ownerId, result);
  }
};

export const getActionConfigurationEntries = (component: IConfigurableFormComponent, ownerId: string): IConfigurableActionConfiguration[] => {
  const result: IConfigurableActionConfiguration[] = [];
  collectActionConfigurations(component, ownerId, result);
  return result;
};

export const replaceScriptContextsInValue = (value: unknown, pattern: RegExp, replacement: string): unknown => {
  if (typeof value === 'string')
    return value.replace(pattern, () => replacement);

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      value[index] = replaceScriptContextsInValue(item, pattern, replacement);
    });
    return value;
  }

  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      record[key] = replaceScriptContextsInValue(record[key], pattern, replacement);
    }
  }

  return value;
};

const DATA_LIST_COMPONENT_TYPE = 'datalist';

export const migrateScriptContexts = (component: IConfigurableFormComponent, dataContextName: string | undefined, tableName: string | undefined, tableComponentType?: string): void => {
  if (isNullOrWhiteSpace(dataContextName) || isNullOrWhiteSpace(tableName))
    return;

  const record = component as unknown as Record<string, unknown>;
  const replacements: Array<[RegExp, string]> = [];

  // ComponentApiInstance.updateApi registers APIs under the camel-cased component name,
  // so migrated references must use the same normalized name to resolve.
  const apiName = toCamelCase(tableName, { keepLeadingSeparators: false });

  if (tableComponentType === DATA_LIST_COMPONENT_TYPE) {
    replacements.push([
      new RegExp(`contexts\\.${escapeRegExp(dataContextName)}\\.api\\.refreshTable(?![\\w$])`, 'g'),
      `form.components.${apiName}.refreshList`,
    ]);
  }

  replacements.push([
    new RegExp(`contexts\\.${escapeRegExp(dataContextName)}\\.api(?![\\w$])`, 'g'),
    `form.components.${apiName}`,
  ]);

  replacements.push([
    new RegExp(`contexts\\.${escapeRegExp(dataContextName)}(?![\\w$])`, 'g'),
    `form.components.${apiName}`,
  ]);

  for (const key of Object.keys(record)) {
    for (const [pattern, replacement] of replacements) {
      record[key] = replaceScriptContextsInValue(record[key], pattern, replacement);
    }
  }
};

export const migrateDataContext = (flatStructure: IFlatComponentsStructure): IFlatComponentsStructure => {
  const { allComponents } = flatStructure;
  for (const key in allComponents) {
    if (allComponents.hasOwnProperty(key)) {
      const component = allComponents[key];
      if (!isConfigurableFormComponent(component) || component.type !== 'dataContext')
        continue;

      const tableComponent = findFirstNestedTableComponent(flatStructure, component.id);
      if (tableComponent) {
        for (const ownerKey in allComponents) {
          if (!allComponents.hasOwnProperty(ownerKey))
            continue;
          const ownerComponent = allComponents[ownerKey];
          if (!isConfigurableFormComponent(ownerComponent))
            continue;

          migrateScriptContexts(ownerComponent, component.componentName, tableComponent.componentName, tableComponent.type);

          const actionConfigurations = getActionConfigurationEntries(ownerComponent, component.id);
          for (const actionConfiguration of actionConfigurations) {
            actionConfiguration.actionOwner = tableComponent.id;
          }
        }
      }

      const dataContext = component as ITableContextComponentProps;
      delete dataContext.sourceType;
      delete dataContext.entityType;
      delete dataContext.endpoint;
      delete dataContext.customReorderEndpoint;
      delete dataContext.components;
      delete dataContext.dataFetchingMode;
      delete dataContext.defaultPageSize;
      delete dataContext.grouping;
      delete dataContext.sortMode;
      delete dataContext.strictSortBy;
      delete dataContext.strictSortOrder;
      delete dataContext.standardSorting;
      delete dataContext.allowReordering;
      delete dataContext.permanentFilter;
      delete dataContext.disableRefresh;
      delete dataContext.onBeforeRowReorder;
      delete dataContext.onAfterRowReorder;

      dataContext.type = 'container';
      dataContext.componentName = `${dataContext.componentName}Container`;
      dataContext.propertyName = `${dataContext.propertyName}Container`;
    }
  }
  return flatStructure;
};
