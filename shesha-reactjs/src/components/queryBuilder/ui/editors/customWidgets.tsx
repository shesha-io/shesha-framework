import React from 'react';
import { hasCustomQBSettings, IProperty, propertyHasQBConfig } from '@/providers/queryBuilder/models';
import { isDefined } from '@/utils/nullables';
import { FieldKind, QueryField } from '../../catalogue/fields';
import { OperatorDef } from '../../catalogue/operators';
import { EditorValue } from './types';

export type CustomWidgetRegistry = Record<string, unknown> | undefined;

interface CustomWidgetDefinition {
  factory: (props: Record<string, unknown>) => React.ReactNode;
}

export interface ResolvedCustomWidget {
  widget: CustomWidgetDefinition;
  fieldSettings: Record<string, unknown> | undefined;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

const isWidgetDefinition = (value: unknown): value is CustomWidgetDefinition => isRecord(value) && typeof value['factory'] === 'function';

const DEFAULT_WIDGET_NAMES: Partial<Record<FieldKind, string>> = {
  text: 'text',
  number: 'number',
  date: 'date',
  datetime: 'datetime',
  time: 'time',
  boolean: 'boolean',
  refList: 'refListDropdown',
  entityReference: 'entityAutocomplete',
};

const fieldConfigFor = (field: QueryField): Record<string, unknown> | undefined => {
  const metadata: unknown = field.settings.propertyMetadata;
  const property: IProperty = field.property;
  if (hasCustomQBSettings(metadata))
    return metadata.toQueryBuilderField(() => ({ type: property.dataType, label: property.label }));
  if (propertyHasQBConfig(property))
    return property.convert(property);
  return undefined;
};

export const resolveCustomWidget = (field: QueryField, customWidgets: CustomWidgetRegistry): ResolvedCustomWidget | undefined => {
  if (!customWidgets) return undefined;

  const config = fieldConfigFor(field);
  const configPrefer = Array.isArray(config?.['preferWidgets']) ? config['preferWidgets'].filter((name): name is string => typeof name === 'string') : [];
  const configType = typeof config?.['type'] === 'string' ? [config['type']] : [];
  const propertyPrefer = field.property.preferWidgets ?? [];
  const defaultName = DEFAULT_WIDGET_NAMES[field.kind];
  const candidates = [...configPrefer, ...configType, ...propertyPrefer, ...(defaultName !== undefined ? [defaultName] : [])];

  for (const name of candidates) {
    const widget = customWidgets[name];
    if (isWidgetDefinition(widget)) {
      const fieldSettings = isRecord(config?.['fieldSettings']) ? config['fieldSettings'] : undefined;
      return { widget, fieldSettings };
    }
  }
  return undefined;
};

interface CustomWidgetEditorProps {
  resolved: ResolvedCustomWidget;
  field: QueryField;
  operator: OperatorDef | undefined;
  value: EditorValue;
  onChange: (value: EditorValue) => void;
  readOnly: boolean;
  placeholder: string;
}

export const CustomWidgetEditor: React.FC<CustomWidgetEditorProps> = ({ resolved, field, operator, value, onChange, readOnly, placeholder }) => {
  const rendered = resolved.widget.factory({
    value,
    setValue: onChange,
    readonly: readOnly,
    placeholder,
    field: field.path,
    fieldDefinition: field.property,
    operator: operator?.key,
    fieldSettings: resolved.fieldSettings ?? field.settings,
    customProps: {},
  });
  if (!isDefined(rendered)) return null;
  return <div className="sha-query-builder-widget-host">{rendered}</div>;
};
