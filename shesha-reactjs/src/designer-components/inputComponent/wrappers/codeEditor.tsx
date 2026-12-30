import { ICodeEditorSettingsInputProps } from '@/designer-components/settingsInput/interfaces';
import { useCallback, useMemo } from 'react';
import { ICodeEditorProps } from '@/designer-components/codeEditor/interfaces';
import { IObjectMetadata } from '@/interfaces';
import { executeScript } from '@/providers/form/utils/scripts';
import { FCUnwrapped, useShaFormInstance } from '@/providers';
import { useMetadataBuilderFactory } from '@/utils';
import { getEditor } from '../utils';
import { isObjectMetadata } from '@/interfaces/metadata';
import { toCamelCase } from '@/utils/string';

import { isDefined, isNotNullOrWhiteSpace, undefinedIfEmpty } from '@/utils/nullables';

export const CodeEditorWrapper: FCUnwrapped<ICodeEditorSettingsInputProps> = (props) => {
  const { mode, language, availableConstantsExpression, resultTypeExpression, value, readOnly, description, label, propertyName, onChange, templateSettings, wrapInTemplate } = props;
  const functionName = `get${toCamelCase(undefinedIfEmpty((typeof label === 'string' ? label : undefined)) ?? (propertyName), { pascalCase: true })}`;

  const codeEditorProps: ICodeEditorProps = {
    readOnly: readOnly,
    description: description,
    mode: mode ?? 'dialog',
    language: language ?? 'typescript',
    fileName: propertyName,
    label: label ?? propertyName,
    wrapInTemplate: wrapInTemplate ?? true,
    value: value,
    onChange: onChange,
    templateSettings: templateSettings ?? { functionName: functionName },
  };
  const formInstance = useShaFormInstance();
  const formData = formInstance.formData;
  const metadataBuilderFactory = useMetadataBuilderFactory();
  const constantsAccessor = useCallback((): Promise<IObjectMetadata> => {
    if (!isNotNullOrWhiteSpace(availableConstantsExpression?.trim()))
      return Promise.reject("AvailableConstantsExpression is mandatory");

    const metadataBuilder = metadataBuilderFactory();

    return executeScript<IObjectMetadata>(availableConstantsExpression, { data: formData, metadataBuilder });
  }, [availableConstantsExpression, metadataBuilderFactory, formData]);

  const resultTypeAccessor = useMemo((): (() => Promise<IObjectMetadata>) | undefined => {
    if (!isDefined(resultTypeExpression) || (typeof resultTypeExpression === 'string' && !resultTypeExpression.trim()))
      return undefined;

    const metadataBuilder = metadataBuilderFactory();
    if (typeof resultTypeExpression === 'string')
      return () => executeScript<IObjectMetadata>(resultTypeExpression, { data: formData, metadataBuilder });
    if (typeof resultTypeExpression === 'function')
      return () => resultTypeExpression({ data: isDefined(formData) ? formData as Record<string, unknown> : {}, metadataBuilder, form: formInstance })
        .then((meta) => {
          if (!isObjectMetadata(meta))
            throw new Error(`ResultTypeExpression must return IObjectMetadata`);
          return meta;
        });

    return undefined;
  }, [resultTypeExpression, metadataBuilderFactory, formInstance, formData]);

  // TODO: move to wrapper, add `constantsAccessor`
  return getEditor(availableConstantsExpression, codeEditorProps, constantsAccessor, resultTypeAccessor);
};
