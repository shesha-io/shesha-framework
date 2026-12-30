// Utility functions for view generation logic

import { evaluateString } from "@/providers/form/utils";
import { DataTypes } from "@/interfaces/dataTypes";
import { nanoid } from "@/utils/uuid";
import { COLUMN_FLEX, COLUMN_GUTTER_X, COLUMN_GUTTER_Y,
  COLUMN_WIDTH_BOOLEAN, COLUMN_WIDTH_DATE, COLUMN_WIDTH_DEFAULT,
  COLUMN_WIDTH_ENTITY_REFERENCE, COLUMN_WIDTH_FILE,
  COLUMN_WIDTH_NUMBER, COLUMN_WIDTH_REFERENCE_LIST_ITEM,
  COLUMN_WIDTH_STRING, COLUMN_WIDTH_STRING_MULTILINE, COLUMN_WIDTH_TIME, ROW_COUNT } from "../constants";
import { FormMetadataHelper } from "./formMetadataHelper";
import pluralize from 'pluralize';
import { EditMode, IComponentsContainer, IConfigurableFormComponent, IPropertyMetadata, isComponentsContainer, isConfigurableFormComponent } from "@/interfaces";
import { FormBuilderFactory } from "@/form-factory/interfaces";
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';

function findContainersWithPlaceholderRecursive(
  token: unknown,
  placeholder: string,
  results: IComponentsContainer[],
  visited: WeakSet<object>,
): void {
  if (!isDefined(token)) return;

  if (typeof token === 'object') {
    if (visited.has(token)) return;
    visited.add(token);
    if (isConfigurableFormComponent(token) && (token.componentName === placeholder || token.propertyName === placeholder) && isComponentsContainer(token)) {
      results.push(token);
    }
    if (Array.isArray(token)) {
      token.forEach((item) =>
        findContainersWithPlaceholderRecursive(item, placeholder, results, visited),
      );
    } else {
      Object.entries(token).forEach(([_key, value]) => {
        findContainersWithPlaceholderRecursive(value, placeholder, results, visited);
      });
    }
  }
}

export function findContainersWithPlaceholder(markup: object, placeholder: string): IComponentsContainer[] {
  const containers: IComponentsContainer[] = [];
  const visited = new WeakSet();
  findContainersWithPlaceholderRecursive(markup, placeholder, containers, visited);
  return containers;
}

function findComponentsWithPlaceholderRecursive(
  token: unknown,
  placeholder: string,
  results: IConfigurableFormComponent[],
  visited: WeakSet<object>,
): void {
  if (!isDefined(token)) return;

  if (typeof token === 'object') {
    if (visited.has(token)) return;
    visited.add(token);
    if (isConfigurableFormComponent(token) && (token.componentName === placeholder || token.propertyName === placeholder)) {
      results.push(token);
    }
    if (Array.isArray(token)) {
      token.forEach((item) =>
        findComponentsWithPlaceholderRecursive(item, placeholder, results, visited),
      );
    } else {
      Object.entries(token).forEach(([_key, value]) => {
        findComponentsWithPlaceholderRecursive(value, placeholder, results, visited);
      });
    }
  }
}

export function findComponentsWithPlaceholder(markup: object, placeholder: string): IConfigurableFormComponent[] {
  const components: IConfigurableFormComponent[] = [];
  const visited = new WeakSet();
  findComponentsWithPlaceholderRecursive(markup, placeholder, components, visited);
  return components;
}

/**
 * Casts the provided data to the specified extension type T.
 * Throws an error if the data is not an object.
 * @template T The target type to cast to.
 * @param data The data to cast.
 * @returns The data cast to type T.
 * @throws {Error} If the data is not an object.
 */
export function castToExtensionType<T>(data: unknown): T {
  if (!isDefined(data) || typeof data !== 'object') {
    throw new Error(`Invalid extension data: expected object, got ${typeof data}`);
  }
  return data as T;
}

/**
 * Converts a technical model type name to a user-friendly pluralized form
 * @param modelType The fully qualified model type name (e.g. "Shesha.Domain.Person")
 * @returns A humanized and pluralized string (e.g. "People" for "Person")
 */
export function humanizeModelType(modelType: string): string {
  if (!modelType) return '';

  // Extract the class name from the fully qualified name
  const parts = modelType.split('.');
  const name = parts[parts.length - 1];

  // Convert from PascalCase to space-separated words (e.g. "PersonAddress" -> "Person Address")
  const humanized = !isNullOrWhiteSpace(name)
    ? name.replace(/([A-Z])/g, ' $1').trim()
    : "";

  // Handle empty string case
  if (!humanized) return '';

  // Use pluralize library to handle all pluralization rules
  return pluralize(humanized);
}

export function processBaseMarkup(markup: string, replacements: Record<string, unknown>): string {
  return evaluateString(markup, replacements, true);
}

export function getDataTypePriority(dataType: string | null | undefined, dataFormat?: string | null): number {
  if (isNullOrWhiteSpace(dataType)) return 99;

  switch (dataType) {
    case DataTypes.string:
      // Handle multiline strings separately
      return dataFormat === 'multiline' ? 6 : 1;
    case DataTypes.referenceListItem:
      return 2;
    case DataTypes.boolean:
      return 3;
    case DataTypes.number:
      return 4;
    case DataTypes.entityReference:
      return 5;
    default:
      return 99; // Other data types have lower priority
  }
}

/**
 * Gets sensible column width ranges based on data type
 * @param dataType The data type to get width for
 * @param dataFormat Optional data format for the data type
 * @returns Object containing min and max width values
 */
export function getColumnWidthByDataType(dataType: string | null | undefined, dataFormat?: string | null): { min: number; max: number } {
  if (isNullOrWhiteSpace(dataType)) return COLUMN_WIDTH_DEFAULT; // Default values

  switch (dataType) {
    case DataTypes.boolean:
      return COLUMN_WIDTH_BOOLEAN;

    case DataTypes.number:
      return COLUMN_WIDTH_NUMBER;

    case DataTypes.date:
    case DataTypes.dateTime:
      return COLUMN_WIDTH_DATE;

    case DataTypes.time:
      return COLUMN_WIDTH_TIME;

    case DataTypes.string:
      if (dataFormat === 'multiline') {
        return COLUMN_WIDTH_STRING_MULTILINE;
      }

      return COLUMN_WIDTH_STRING;

    case DataTypes.referenceListItem:
      return COLUMN_WIDTH_REFERENCE_LIST_ITEM;

    case DataTypes.entityReference:
      return COLUMN_WIDTH_ENTITY_REFERENCE;

    case DataTypes.file:
      return COLUMN_WIDTH_FILE;

    default:
      return COLUMN_WIDTH_DEFAULT;
  }
};

/**
 * Adds details panel components to the markup.
 * Organizes properties into columns if there are more than five, otherwise adds them in a single column.
 * Properties are sorted with required fields first, then by dataType priority.
 *
 * @param metadata The properties metadata.
 * @param markup The JSON markup object.
 * @param metadataHelper The metadata helper instance.
 */
export function addDetailsPanel(
  metadata: IPropertyMetadata[],
  markup: object,
  metadataHelper: FormMetadataHelper,
  formBuilderFactory: FormBuilderFactory,
): void {
  const placeholderName = "//*DETAILSPANEL*//";

  const builder = formBuilderFactory();

  const detailsPanelContainer = findContainersWithPlaceholder(markup, placeholderName);

  if (detailsPanelContainer.length === 0) {
    throw new Error(`No details panel container found in the markup with placeholder ${placeholderName}.`);
  }

  // Sort the properties: required fields first, then by dataType priority
  const sortedMetadata = [...metadata].sort((a, b) => {
    // Sort by required status (required first)
    if (a.required !== b.required) {
      return a.required === true ? -1 : 1;
    }

    // Sort by dataType priority only
    const priorityA = getDataTypePriority(a.dataType, a.dataFormat);
    const priorityB = getDataTypePriority(b.dataType, b.dataFormat);

    return priorityA - priorityB;
  });

  const column1: IConfigurableFormComponent[] = [];
  const column2: IConfigurableFormComponent[] = [];
  if (sortedMetadata.length > ROW_COUNT) {
    sortedMetadata.forEach((prop, index) => {
      const columnBuilder = formBuilderFactory();
      try {
        metadataHelper.getConfigFields(prop, columnBuilder);
      } catch (err) {
        console.warn(`Skipping property '${prop.path}' due to error:`, err);
      }

      if (index % 2 === 0) {
        column1.push(...columnBuilder.toJson());
      } else {
        column2.push(...columnBuilder.toJson());
      };
    });

    builder.addColumns({
      id: nanoid(),
      propertyName: "detailsPanel",
      label: "Details Panel",
      editMode: 'inherited' as EditMode,
      hideLabel: true,
      hidden: false,
      componentName: "detailsPanel",
      gutterX: COLUMN_GUTTER_X,
      gutterY: COLUMN_GUTTER_Y,
      columns: [{
        id: nanoid(),
        flex: COLUMN_FLEX,
        offset: 0,
        push: 0,
        pull: 0,
        components: column1,
      },
      {
        id: nanoid(),
        flex: COLUMN_FLEX,
        offset: 0,
        push: 0,
        pull: 0,
        components: column2,
      }],
    });
  } else {
    sortedMetadata.forEach((prop) => {
      try {
        metadataHelper.getConfigFields(prop, builder);
      } catch (err) {
        console.warn(`Skipping property '${prop.path}' due to error:`, err);
      }
    });
  }

  if (isDefined(detailsPanelContainer[0])) {
    detailsPanelContainer[0].components.push(...builder.toJson());
  }
}
