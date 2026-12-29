import { nanoid } from '@/utils/uuid';
import { ColumnsItemProps, IConfigurableColumnsProps, IDataColumnsProps, isColumnGroupProps, isDataColumn } from '@/providers/datatableColumnsConfigurator/models';
import { IExpressionExecuterArguments, executeScriptSync } from '@/providers/form/utils';
import { IModelMetadata, IPropertyMetadata, isEntityMetadata, isPropertiesArray, isPropertiesLoader } from '@/interfaces/metadata';
import { ArrayFormats, DataTypes } from '@/interfaces/dataTypes';
import { camelcaseDotNotation, toCamelCase, humanizeString } from '@/utils/string';
import { isDefined, isNotEmpty, isNotNullOrWhiteSpace, isNullOrWhiteSpace, undefinedIfEmpty } from '@/utils/nullables';
import { IConfigurableFormComponent } from '@/interfaces/formDesigner';
import { IStyleValue } from '@/providers/form/models';
import { isNonEmptyArray } from '@/utils/array';
import { IBorderValue } from '@/designer-components/_settings/utils/border/interfaces';
import { DEFAULT_FONT_TYPE } from '@/designer-components/_settings/utils/font/utils';

const NEW_KEY = ['{{NEW_KEY}}', '{{GEN_KEY}}'];
const MAX_NUMBER_OF_DEFAULT_COLS = 20;

export const generateNewKey = (json: IConfigurableFormComponent[]): IConfigurableFormComponent[] => {
  try {
    let stringify = JSON.stringify(json);

    NEW_KEY.forEach((key) => {
      stringify = stringify.replaceAll(key, nanoid());
    });

    return JSON.parse(stringify);
  } catch {
    return json;
  }
};

export const flattenConfiguredColumns = (items?: ColumnsItemProps[]): IConfigurableColumnsProps[] => {
  const safeItems = Array.isArray(items) ? items : [];
  const result: IConfigurableColumnsProps[] = [];

  const walk = (item: ColumnsItemProps): void => {
    if (!isDefined(item))
      return;

    if (isColumnGroupProps(item) && isNonEmptyArray(item.childItems)) {
      item.childItems.forEach(walk);
      return;
    }

    result.push(item as IConfigurableColumnsProps);
  };

  safeItems.forEach(walk);
  return result;
};

export const getDataColumnAccessor = (column: IConfigurableColumnsProps): string => {
  const candidate = isDataColumn(column)
    ? column.propertyName
    : undefinedIfEmpty(column.accessor) ?? (column.id || (''));
  return camelcaseDotNotation(candidate);
};

export const collectMetadataPropertyPaths = (properties: IPropertyMetadata[]): string[] => {
  const names = new Set<string>();

  const normalize = (value?: string | null): string => {
    return isNotNullOrWhiteSpace(value) ? camelcaseDotNotation(value) : '';
  };

  const walk = (property: IPropertyMetadata, prefix: string = ''): void => {
    if (!isDefined(property))
      return;

    const segment = normalize(property.path);
    if (!segment) return;

    const fullPath = prefix && !segment.startsWith(`${prefix}.`)
      ? `${prefix}.${segment}`
      : segment;

    names.add(fullPath);

    const columnName = normalize(property.columnName);
    if (columnName) {
      names.add(columnName);
      if (prefix && !columnName.startsWith(`${prefix}.`)) {
        names.add(`${prefix}.${columnName}`);
      }
    }

    if (isPropertiesArray(property.properties)) {
      property.properties.forEach((child) => walk(child, fullPath));
    }
  };

  properties.forEach((property) => walk(property));

  return Array.from(names);
};

export const filterVisibility =
  (context: IExpressionExecuterArguments) =>
    ({ customVisibility }: IConfigurableColumnsProps): boolean => {
      return isNotNullOrWhiteSpace(customVisibility)
        ? executeScriptSync<boolean>(customVisibility, context) ?? false
        : true;
    };

export const defaultStyles = (): Required<Pick<IStyleValue, 'background' | 'font' | 'border' | 'dimensions' | 'shadow'>> => {
  return {
    background: { type: 'color', color: '#fff' },
    font: { weight: '400', size: 14, color: '#000', type: DEFAULT_FONT_TYPE, align: 'left' },
    border: {
      border: {
        all: { width: '1px', style: 'solid', color: '#d9d9d9' },
        top: { width: '1px', style: 'solid', color: '#d9d9d9' },
        bottom: { width: '1px', style: 'solid', color: '#d9d9d9' },
        left: { width: '1px', style: 'solid', color: '#d9d9d9' },
        right: { width: '1px', style: 'solid', color: '#d9d9d9' },
      },
      radius: { all: 6, topLeft: 6, topRight: 6, bottomLeft: 6, bottomRight: 6 },
      borderType: 'all',
      radiusType: 'all',
    },
    dimensions: { width: '100%', height: 'auto', minHeight: 'auto', maxHeight: 'auto', minWidth: '0px', maxWidth: 'none' },
    shadow: {
      offsetX: 0,
      offsetY: 2,
      blurRadius: 8,
      spreadRadius: 0,
      color: 'rgba(0, 0, 0, 0.1)',
    },
  };
};

export const getTableDefaults = (): {
  rowHeight: string;
  rowPadding: string;
  rowBorder: string;
  headerFontSize: string;
  headerFontWeight: string;
  rowAlternateBackgroundColor: string;
  striped: boolean;
  hoverHighlight: boolean;
  headerBackgroundColor: string;
  headerFontFamily: string;
  actionIconSize: string;
} => {
  return {
    rowHeight: 'auto',
    rowPadding: '8px 12px',
    rowBorder: 'none',

    headerFontSize: '14px',
    headerFontWeight: '500',
    headerBackgroundColor: '#fafafa',
    headerFontFamily: DEFAULT_FONT_TYPE,

    rowAlternateBackgroundColor: '#f5f5f5',
    striped: true,
    hoverHighlight: true,
    actionIconSize: '14px',
  };
};

export const getTableSettingsDefaults = (): {
  tableSettings: {
    rowHeight: string;
    rowPadding: string;
    rowBorder: string;
    headerFontSize: string;
    headerFontWeight: string;
    rowAlternateBackgroundColor: string;
    striped: boolean;
    hoverHighlight: boolean;
    headerBackgroundColor: string;
  };
} => {
  const flatDefaults = getTableDefaults();
  return {
    tableSettings: flatDefaults,
  };
};

// Auditing columns to exclude from default column generation
const AUDITING_COLUMNS = Object.freeze([
  'id',
  // 'isDeleted',
  // 'deleterUserId',
  // 'deletionTime',
  // 'lastModificationTime',
  // 'lastModifierUserId',
  // 'creationTime',
  // 'creatorUserId',
  'markup',
]);

// Supported data types for table columns
const SUPPORTED_COLUMN_DATA_TYPES = [
  'string',
  'number',
  'boolean',
  'date',
  'date-time',
  DataTypes.referenceListItem,
];
const fetchSupportedByDataTable: PropertyMetadataPredicate = (property) => {
  return SUPPORTED_COLUMN_DATA_TYPES.includes(property.dataType);
};

/**
 * Data types worth fetching for consumers that bind an item form rather than grid columns (DataList,
 * Kanban). `array` and `object` stay out: collections of entities break `ProjectionHelper` on the
 * back-end (issue #4961), and nested objects need dot-notation paths.
 */
export const fetchSupportedByNonDataTable: PropertyMetadataPredicate = (property) => {
  const simpleDataTypes = [
    ...SUPPORTED_COLUMN_DATA_TYPES,
    DataTypes.guid,
    DataTypes.time,
    DataTypes.entityReference,
  ];
  return simpleDataTypes.includes(property.dataType) || (property.dataType === DataTypes.array && property.dataFormat === ArrayFormats.simple);
};

/** Item forms bind more fields than a grid shows, so the 20-column cap is too low. */
export const MAX_NUMBER_OF_FETCH_COLS = 100;

/**
 * Filters metadata properties to exclude auditing and framework-related properties
 * @param properties - Array of property metadata
 * @returns Filtered array of properties suitable for table columns
 */
const filterPropertiesForTable = (properties: IPropertyMetadata[]): IPropertyMetadata[] => {
  return properties.filter((prop: IPropertyMetadata) => {
    const columnName = (undefinedIfEmpty(prop.path) ?? undefinedIfEmpty(prop.columnName) ?? (''));
    const isAuditing = AUDITING_COLUMNS.includes(columnName.toLowerCase());
    const isFramework = prop.isFrameworkRelated === true;
    const isId = columnName.toLowerCase() === 'id';
    return !isAuditing && !isFramework && !isId;
  });
};

export type PropertyMetadataPredicate = (property: IPropertyMetadata) => boolean;

/**
 * Filters properties by supported data types for table columns
 * @param properties - Array of property metadata
 * @returns Properties with supported data types for table display
 */
export const filterPropertiesBySupportedTypes = (
  properties: IPropertyMetadata[],
  predicate: PropertyMetadataPredicate = fetchSupportedByDataTable,
): IPropertyMetadata[] => {
  return properties.filter((property: IPropertyMetadata) => {
    return predicate(property);
  });
};

/**
 * Converts property metadata to DataTable column configuration
 * @param property - Property metadata
 * @param index - Column index for sorting
 * @returns DataTable column configuration
 */
const propertyToDataColumn = (property: IPropertyMetadata, index: number): IDataColumnsProps => {
  // Guard against undefined or empty property.path
  const rawPath = property.path;
  const fallbackId = `col_${index}`;

  return {
    id: rawPath || fallbackId,
    caption: property.label ?? (rawPath ? humanizeString(rawPath) : `Column ${index + 1}`),
    description: property.description ?? undefined,
    columnType: 'data' as const,
    sortOrder: index,
    itemType: 'item' as const,
    isVisible: property.isVisible !== false, // Default to visible unless explicitly false
    propertyName: !isNullOrWhiteSpace(rawPath) ? toCamelCase(rawPath) : fallbackId,
    allowSorting: true,
    accessor: !isNullOrWhiteSpace(rawPath) ? toCamelCase(rawPath) : fallbackId,
  };
};

export interface ICalculateDefaultColumnsOptions {
  propertiesFilter?: PropertyMetadataPredicate | undefined;
  maxColumns?: number | undefined;
}

/**
 * Calculates default columns for a DataTable
 *
 * Processing order:
 * 1. Filter out 'id' and framework-related properties (auditing columns like isDeleted, creationTime, etc. are included)
 * 2. Filter by supported data types (string, number, boolean, date, date-time by default)
 * 3. Apply maxNumber limit (20 by default) to the resulting valid columns
 *
 * @param metadata - Model metadata containing properties
 * @param options - Overrides for the type filter and the column limit
 * @returns Promise resolving to array of DataTable column configurations
 */
export const calculateDefaultColumns = async (
  metadata: IModelMetadata | undefined,
  options?: ICalculateDefaultColumnsOptions,
): Promise<IDataColumnsProps[]> => {
  if (!isDefined(metadata) || !isDefined(metadata.properties)) {
    console.warn('❌ No metadata available for column registration');
    return [];
  }

  let properties: IPropertyMetadata[] = [];

  if (isPropertiesArray(metadata.properties)) {
    properties = metadata.properties;
  } else if (isPropertiesLoader(metadata.properties)) {
    try {
      properties = await metadata.properties();
      if (!isDefined(properties)) {
        console.warn('⚠️ PropertiesLoader returned null/undefined, using empty array');
        properties = [];
      }
    } catch (error) {
      console.warn('❌ Failed to load properties from PropertiesLoader:', error);
      return [];
    }
  } else {
    // metadata.properties is null or undefined
    return [];
  }

  // Filter out framework-related properties (include auditing columns)
  const filteredProperties = filterPropertiesForTable(properties);

  // Get properties suitable for table columns (filter by supported types)
  const supportedProperties = filterPropertiesBySupportedTypes(filteredProperties, options?.propertiesFilter);

  // Apply maxNumber limit to the list of supported properties
  const maxColumns = options?.maxColumns ?? MAX_NUMBER_OF_DEFAULT_COLS;
  const tableColumns = supportedProperties.length > maxColumns
    ? supportedProperties.slice(0, maxColumns)
    : supportedProperties;

  if (tableColumns.length < supportedProperties.length) {
    const dropped = supportedProperties.slice(maxColumns).map((p) => p.path).join(', ');
    const modelName = isEntityMetadata(metadata) ? metadata.entityType : 'model';
    console.warn(
      `Limit of ${maxColumns} columns reached for '${modelName}'; the following properties are not included: ${dropped}`,
    );
  }

  const columnItems: IDataColumnsProps[] = tableColumns.map(propertyToDataColumn);

  return columnItems;
};

const addPxUnit = (value?: string | number): string => {
  if (!isNotEmpty(value)) return '0px';
  const strValue = String(value);
  if (/^-?\d+\.?\d*$/.test(strValue)) {
    return `${strValue}px`;
  }
  return strValue;
};

export const convertRowDimensionsToHeight = (height: string | number | undefined): string | undefined => {
  return isDefined(height)
    ? addPxUnit(height)
    : undefined;
};

export type RowStylingBoxType = {
  padding?: {
    top?: string | number | undefined;
    right?: string | number | undefined;
    bottom?: string | number | undefined;
    left?: string | number | undefined;
  } | undefined;
  paddingTop?: string | number | undefined;
  paddingRight?: string | number | undefined;
  paddingBottom?: string | number | undefined;
  paddingLeft?: string | number | undefined;
};

export const convertRowPaddingFieldsToPadding = (
  top?: string,
  right?: string,
  bottom?: string,
  left?: string,
): string | undefined => {
  // If none of the fields are provided, return undefined
  if (!isNotNullOrWhiteSpace(top) && !isNotNullOrWhiteSpace(right) && !isNotNullOrWhiteSpace(bottom) && !isNotNullOrWhiteSpace(left)) return undefined;

  const topPx = addPxUnit(top);
  const rightPx = addPxUnit(right);
  const bottomPx = addPxUnit(bottom);
  const leftPx = addPxUnit(left);

  if (topPx === rightPx && rightPx === bottomPx && bottomPx === leftPx) {
    return topPx;
  }

  if (topPx === bottomPx && leftPx === rightPx) {
    return `${topPx} ${leftPx}`;
  }

  return `${topPx} ${rightPx} ${bottomPx} ${leftPx}`;
};

/** @deprecated Use convertRowPaddingFieldsToPadding instead */
export const convertRowStylingBoxToPadding = (rowStylingBox?: string | RowStylingBoxType): string | undefined => {
  if (!isDefined(rowStylingBox)) return undefined;

  let stylingBox: RowStylingBoxType;
  if (typeof rowStylingBox === 'string') {
    try {
      stylingBox = JSON.parse(rowStylingBox) as RowStylingBoxType;
    } catch (e) {
      console.warn('Failed to parse rowStylingBox JSON:', e);
      return undefined;
    }
  } else {
    stylingBox = rowStylingBox;
  }

  let top: string | number | undefined;
  let right: string | number | undefined;
  let bottom: string | number | undefined;
  let left: string | number | undefined;

  if (isDefined(stylingBox.padding)) {
    top = stylingBox.padding.top;
    right = stylingBox.padding.right;
    bottom = stylingBox.padding.bottom;
    left = stylingBox.padding.left;
  } else if (isNotEmpty(stylingBox.paddingTop) || isNotEmpty(stylingBox.paddingRight) ||
    isNotEmpty(stylingBox.paddingBottom) || isNotEmpty(stylingBox.paddingLeft)) {
    top = stylingBox.paddingTop;
    right = stylingBox.paddingRight;
    bottom = stylingBox.paddingBottom;
    left = stylingBox.paddingLeft;
  } else {
    return undefined;
  }

  const topPx = addPxUnit(top);
  const rightPx = addPxUnit(right);
  const bottomPx = addPxUnit(bottom);
  const leftPx = addPxUnit(left);

  if (topPx === rightPx && rightPx === bottomPx && bottomPx === leftPx) {
    return topPx;
  }

  if (topPx === bottomPx && leftPx === rightPx) {
    return `${topPx} ${leftPx}`;
  }

  return `${topPx} ${rightPx} ${bottomPx} ${leftPx}`;
};

export const convertRowBorderStyleToBorder = (rowBorderStyle?: IBorderValue): string | undefined => {
  if (!isDefined(rowBorderStyle?.border)) return undefined;

  const { borderType, border } = rowBorderStyle;

  if (borderType === 'all' && isDefined(border.all)) {
    const { width, style, color } = border.all;
    if (!isNotEmpty(width) || !isNotNullOrWhiteSpace(style) || !isNotNullOrWhiteSpace(color)) return undefined;
    return `${addPxUnit(width)} ${style} ${color}`;
  }

  const firstBorder = border.top ?? border.right ?? border.bottom ?? (border.left);
  if (isDefined(firstBorder)) {
    const { width, style, color } = firstBorder;
    if (!isNotEmpty(width) || !isNotNullOrWhiteSpace(style) || !isNotNullOrWhiteSpace(color)) return undefined;
    return `${addPxUnit(width)} ${style} ${color}`;
  }

  return undefined;
};
