import { FC, useCallback } from 'react';
import { useFormDesigner } from '@/providers/formDesigner';
import { ComponentPropertiesEditor } from './componentPropertiesEditor';
import ParentProvider from '@/providers/parentProvider/index';
import { useFormPersister } from '@/providers/formPersisterProvider';
import { SourceFilesFolderProvider } from '@/providers/sourceFileManager/sourcesFolderProvider';
import { IConfigurableFormComponent, IPersistedFormProps, IToolboxComponent, IToolboxComponentBase } from '@/interfaces';
import { toCamelCase } from '@/utils/string';
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';

const getSourceFolderForComponent = (componentModel: IConfigurableFormComponent, formProps: IPersistedFormProps | null): string => {
  if (!isDefined(componentModel) || !isDefined(formProps))
    return "";

  const componentUid = (!isNullOrWhiteSpace(componentModel.componentName) ? toCamelCase(componentModel.componentName, { keepLeadingSeparators: false }) : undefined) ?? componentModel.id;
  return `/forms/${formProps.module}/${formProps.name}/${componentUid}`;
};

export interface IComponentPropertiesEditrorProps {
  componentModel: IConfigurableFormComponent;
  readOnly: boolean;
  toolboxComponent: IToolboxComponentBase;
}
export const ComponentProperties: FC<IComponentPropertiesEditrorProps> = (props) => {
  const { componentModel, readOnly, toolboxComponent } = props;
  const { id } = componentModel;
  const { updateComponent } = useFormDesigner();

  const { formProps } = useFormPersister();

  const onSave = useCallback((values: IConfigurableFormComponent) => {
    if (!readOnly)
      return updateComponent({ componentId: id, updater: () => ({ ...values, id }) });
    return Promise.resolve();
  }, [id, readOnly, updateComponent]);

  const sourcesFolder = getSourceFolderForComponent(componentModel, formProps);

  return (
    <SourceFilesFolderProvider folder={sourcesFolder}>
      <ParentProvider model={{ readOnly: readOnly, disabled: false }}>
        <ComponentPropertiesEditor
          key={id}
          componentModel={componentModel}
          readOnly={readOnly}
          onSave={onSave}
          autoSave={true}
          toolboxComponent={toolboxComponent as IToolboxComponent}
        />
      </ParentProvider>
    </SourceFilesFolderProvider>
  );
};
