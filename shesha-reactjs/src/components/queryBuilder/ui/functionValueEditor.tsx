import React from 'react';
import { Input, InputNumber, Select } from 'antd';
import { FunctionArgDef, FunctionDef, getFunction, getFunctionsForArgEditor, getFunctionsForKind } from '../catalogue/functions';
import { QueryField } from '../catalogue/fields';
import { FunctionArgValue, FunctionCall, FunctionValue } from '../model/types';
import { FieldPicker } from './fieldPicker';

const argDefaults = (def: FunctionDef | undefined): FunctionArgValue[] =>
  (def?.args ?? []).map((arg) => arg.editor === 'date-base' ? { kind: 'now' } : arg.editor === 'text-base' ? { kind: 'field' } : { kind: 'literal' });

type ArgBaseKind = 'now' | 'field' | 'literal' | 'function';

const baseOptionsFor = (arg: FunctionArgDef): { value: ArgBaseKind; label: string }[] => {
  const chainable = getFunctionsForArgEditor(arg.editor).length > 0;
  const options: { value: ArgBaseKind; label: string }[] = arg.editor === 'date-base'
    ? [{ value: 'now', label: 'Now' }, { value: 'field', label: 'Field' }]
    : [{ value: 'literal', label: 'Value' }, { value: 'field', label: 'Field' }];
  return chainable ? [...options, { value: 'function', label: 'Function' }] : options;
};

interface FunctionArgEditorProps {
  argDef: FunctionArgDef;
  value: FunctionArgValue;
  onChange: (next: FunctionArgValue) => void;
  field: QueryField;
  readOnly: boolean;
}

const FunctionArgEditorControl: React.FC<FunctionArgEditorProps> = ({ argDef, value, onChange, field, readOnly }) => {
  if (argDef.editor === 'number') {
    return (
      <InputNumber
        size="small"
        {...(value.kind === 'literal' && typeof value.value === 'number' ? { value: value.value } : {})}
        onChange={(next) => onChange({ kind: 'literal', value: typeof next === 'number' ? next : undefined })}
        disabled={readOnly}
        placeholder={argDef.name}
        className="sha-query-builder-function-arg-number"
      />
    );
  }

  if (argDef.editor === 'unit') {
    return (
      <Select
        size="small"
        {...(value.kind === 'literal' && typeof value.value === 'string' ? { value: value.value } : {})}
        onChange={(next: string) => onChange({ kind: 'literal', value: next })}
        options={(argDef.options ?? []).map((unit) => ({ value: unit, label: unit }))}
        disabled={readOnly}
        placeholder={argDef.name}
        popupMatchSelectWidth={false}
        className="sha-query-builder-function-arg-unit"
      />
    );
  }

  const baseKind: ArgBaseKind = value.kind;
  return (
    <span className="sha-query-builder-function-arg-base">
      <Select<ArgBaseKind>
        size="small"
        value={baseKind}
        onChange={(next) => {
          if (next === 'now') onChange({ kind: 'now' });
          else if (next === 'field') onChange({ kind: 'field' });
          else if (next === 'function') onChange({ kind: 'function', call: { name: '', args: [] } });
          else onChange({ kind: 'literal' });
        }}
        options={baseOptionsFor(argDef)}
        disabled={readOnly}
        popupMatchSelectWidth={false}
      />
      {value.kind === 'field' && (
        <span className="sha-query-builder-function-arg-field">
          <FieldPicker
            value={value.path}
            onChange={(path) => onChange({ kind: 'field', path })}
            readOnly={readOnly}
            placeholder="Select field"
            compareTo={field.settings.propertyMetadata}
          />
        </span>
      )}
      {value.kind === 'literal' && (
        <Input
          size="small"
          value={typeof value.value === 'string' || typeof value.value === 'number' ? String(value.value) : ''}
          onChange={(event) => onChange({ kind: 'literal', value: event.target.value })}
          disabled={readOnly}
          placeholder={argDef.name}
          className="sha-query-builder-function-arg-text"
        />
      )}
      {value.kind === 'function' && (
        <FunctionCallEditor
          call={value.call}
          onChange={(call) => onChange({ kind: 'function', call })}
          functions={getFunctionsForArgEditor(argDef.editor)}
          field={field}
          readOnly={readOnly}
        />
      )}
    </span>
  );
};

interface FunctionCallEditorProps {
  call: FunctionCall;
  onChange: (next: FunctionCall) => void;
  functions: FunctionDef[];
  field: QueryField;
  readOnly: boolean;
}

const FunctionCallEditor: React.FC<FunctionCallEditorProps> = ({ call, onChange, functions, field, readOnly }) => {
  const def = getFunction(call.name);
  const args = call.args.length > 0 ? call.args : argDefaults(def);
  return (
    <span className="sha-query-builder-function-call">
      <Select
        size="small"
        {...(call.name === '' ? {} : { value: call.name })}
        onChange={(name: string) => onChange({ name, args: argDefaults(getFunction(name)) })}
        options={functions.map((fn) => ({ value: fn.key, label: fn.label }))}
        disabled={readOnly}
        placeholder="Function"
        popupMatchSelectWidth={false}
        className="sha-query-builder-function-select"
      />
      {def?.args.map((argDef, index) => (
        <FunctionArgEditorControl
          key={`${call.name}-${argDef.name}`}
          argDef={argDef}
          value={args[index] ?? argDefaults(def)[index] ?? { kind: 'literal' }}
          onChange={(next) => {
            const nextArgs = [...args];
            nextArgs[index] = next;
            onChange({ name: call.name, args: nextArgs });
          }}
          field={field}
          readOnly={readOnly}
        />
      ))}
    </span>
  );
};

export interface FunctionValueEditorProps {
  value: FunctionValue;
  onChange: (next: FunctionValue) => void;
  field: QueryField;
  readOnly: boolean;
}

export const FunctionValueEditor: React.FC<FunctionValueEditorProps> = ({ value, onChange, field, readOnly }) => (
  <div className="sha-query-builder-function-editor">
    <FunctionCallEditor
      call={{ name: value.name, args: value.args }}
      onChange={(call) => onChange({ source: 'function', ...call })}
      functions={getFunctionsForKind(field.kind)}
      field={field}
      readOnly={readOnly}
    />
  </div>
);
