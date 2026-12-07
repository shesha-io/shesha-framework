import React from 'react';
import classNames from 'classnames';
import { Input } from 'antd';
import { QueryField, isDateLikeKind } from '../catalogue/fields';
import { OperatorDef } from '../catalogue/operators';
import { createValue } from '../model/factories';
import { RuleNode, RuleValue, ValueSource } from '../model/types';
import { SourceBadge, SourceItem, SourceKey, SourceSelector } from '../sourceSelector';
import { useBuilder } from './context';
import { CustomWidgetEditor, resolveCustomWidget } from './editors/customWidgets';
import { resolveValueEditor } from './editors/registry';
import { EditorValue } from './editors/types';
import { ExpressionValueEditor } from './expressionValueEditor';
import { FunctionValueEditor } from './functionValueEditor';
import { getFunctionsForKind } from '../catalogue/functions';
import { FieldPicker } from './fieldPicker';

const SOURCE_KEYS: Record<ValueSource, SourceKey> = { value: 'value', field: 'field', expression: 'expr', function: 'func' };
const SOURCE_VALUES: Record<SourceKey, ValueSource> = { value: 'value', field: 'field', expr: 'expression', func: 'function' };
const SOURCE_LABELS: Record<ValueSource, string> = { value: 'Value', field: 'Field', expression: 'Expression', function: 'Function' };

interface RuleValueEditorProps {
  rule: RuleNode;
  field: QueryField | undefined;
  operator: OperatorDef | undefined;
}

export const RuleValueEditor: React.FC<RuleValueEditorProps> = ({ rule, field, operator }) => {
  const { dispatch, readOnly, customWidgets } = useBuilder();

  // The design shows the value control before a field is chosen: a source icon and a disabled input.
  if (!field || !operator)
    return (
      <div className="sha-query-builder-value-shell sha-query-builder-value-shell--empty">
        <div className="sha-query-builder-source-slot">
          <SourceBadge source="value" />
        </div>
        <div className="sha-query-builder-value-editor">
          <div className="sha-query-builder-value-editor-slot sha-query-builder-control-slot">
            <Input size="small" disabled placeholder="Enter value" />
          </div>
        </div>
      </div>
    );

  if (operator.cardinality === 0)
    return null;

  const functionsAvailable = getFunctionsForKind(field.kind).length > 0;
  const availableSources = operator.sources.filter((source) => source !== 'function' || functionsAvailable);
  const sourceItems: SourceItem[] = availableSources.map((source) => [SOURCE_KEYS[source], { label: SOURCE_LABELS[source] }]);
  const showRangeSeparator = operator.cardinality === 2 && isDateLikeKind(field.kind);
  const placeholder = `Enter ${field.label}`;

  const valueAt = (index: number): RuleValue => rule.values[index] ?? createValue(operator.sources[0] ?? 'value');

  const setValue = (index: number, value: RuleValue): void => dispatch({ type: 'setValue', id: rule.id, index, value });

  const renderEditor = (index: number): React.ReactNode => {
    const value = valueAt(index);
    switch (value.source) {
      case 'function':
        return (
          <FunctionValueEditor
            value={value}
            onChange={(next) => setValue(index, next)}
            field={field}
            readOnly={readOnly}
          />
        );
      case 'expression':
        return (
          <ExpressionValueEditor
            value={value}
            onChange={(next) => setValue(index, next)}
            readOnly={readOnly}
            showRequiredToggle={operator.expressionLanguage !== 'javascript'}
          />
        );
      case 'field':
        return (
          <FieldPicker
            value={value.path}
            onChange={(path) => setValue(index, { source: 'field', path })}
            readOnly={readOnly}
            placeholder="Select field"
            compareTo={field.settings.propertyMetadata}
          />
        );
      default: {
        const custom = resolveCustomWidget(field, customWidgets);
        if (custom)
          return (
            <CustomWidgetEditor
              resolved={custom}
              field={field}
              operator={operator}
              value={value.value}
              onChange={(next: EditorValue) => setValue(index, { source: 'value', value: next })}
              readOnly={readOnly}
              placeholder={placeholder}
            />
          );
        const Editor = resolveValueEditor(field.kind, operator);
        const title = typeof value.value === 'string' || typeof value.value === 'number' ? String(value.value) : undefined;
        return (
          <div className="sha-query-builder-widget-host" title={title}>
            <Editor
              field={field}
              operator={operator}
              value={value.value}
              onChange={(next: EditorValue) => setValue(index, { source: 'value', value: next })}
              readOnly={readOnly}
              placeholder={placeholder}
            />
          </div>
        );
      }
    }
  };

  const renderSourceSelector = (index: number): React.ReactNode => sourceItems.length > 1 && (
    <div className="sha-query-builder-source-slot">
      <SourceSelector
        variant="value"
        valueSources={sourceItems}
        valueSrc={SOURCE_KEYS[valueAt(index).source]}
        setValueSrc={(key) => dispatch({ type: 'setValueSource', id: rule.id, index, source: SOURCE_VALUES[key] })}
        readonly={readOnly}
      />
    </div>
  );

  if (operator.cardinality === 1) {
    const isExpression = valueAt(0).source === 'expression' || valueAt(0).source === 'function';
    return (
      <div className={classNames('sha-query-builder-value-shell', isExpression && 'is-function')}>
        {renderSourceSelector(0)}
        {isExpression
          ? renderEditor(0)
          : (
            <div className="sha-query-builder-value-editor">
              <div className="sha-query-builder-value-editor-slot sha-query-builder-control-slot">{renderEditor(0)}</div>
            </div>
          )}
      </div>
    );
  }

  return (
    <div className="sha-query-builder-value-shell">
      <div className={classNames('sha-query-builder-value-editor', 'is-range', showRangeSeparator && 'has-separator')}>
        {Array.from({ length: operator.cardinality }).map((_, index) => (
          <React.Fragment key={`${rule.id}-${index}`}>
            {showRangeSeparator && index > 0 && (
              <div className="sha-query-builder-value-range-separator" aria-hidden="true">-</div>
            )}
            <div className={classNames('sha-query-builder-value-editor-slot', 'sha-query-builder-control-slot', (valueAt(index).source === 'expression' || valueAt(index).source === 'function') && 'is-function')}>
              {renderSourceSelector(index)}
              {renderEditor(index)}
            </div>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};
