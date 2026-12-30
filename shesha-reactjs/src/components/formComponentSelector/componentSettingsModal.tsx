import { Modal, Spin } from 'antd';
import { ISettingsFormInstance, IToolboxComponent, IToolboxComponentBase } from '@/interfaces';
import { ReactNode, useRef } from 'react';
import { useMedia } from 'react-use';
import { IConfigurableFormComponent } from '@/providers/form/models';
import { ComponentPropertiesEditor } from '@/components/formDesigner/componentPropertiesPanel/componentPropertiesEditor';

import { isDefined } from '@/utils/nullables';

interface IProps<T extends IConfigurableFormComponent> {
  model: T;
  isVisible: boolean;
  onSave: (model: T) => Promise<void>;
  onCancel: () => void;
  formComponent: IToolboxComponentBase;
  readOnly: boolean;
  propertyFilter?: (name: string) => boolean;
}

function ComponentSettingsModal<T extends IConfigurableFormComponent = IConfigurableFormComponent>({
  formComponent,
  isVisible,
  onSave,
  onCancel,
  readOnly,
  model,
  propertyFilter,
}: IProps<T>): ReactNode {
  const isSmall = useMedia('(max-width: 480px)');
  const formRef = useRef<ISettingsFormInstance | null>(null);

  const saving = false;

  const onCancelClick = (): void => {
    if (isDefined(formRef.current))
      formRef.current.reset();
    onCancel();
  };

  const onOkClick = (): void => {
    if (isDefined(formRef.current))
      formRef.current.submit();
  };

  return (
    <Modal
      width={isSmall ? '90%' : '60%'}
      open={isVisible}
      title="Settings"
      okText="Save"
      onCancel={onCancelClick}
      onOk={onOkClick}
      confirmLoading={saving}
      mask={{ closable: false }}
    >
      <Spin spinning={saving} description="Please wait...">
        <ComponentPropertiesEditor
          isInModal={true}
          componentModel={model}
          readOnly={readOnly}
          onSave={onSave}
          autoSave={false}
          toolboxComponent={formComponent as IToolboxComponent<T>}
          formRef={formRef}
          propertyFilter={propertyFilter}
          layoutSettings={{
            labelCol: { span: 8 },
            wrapperCol: { span: 24 },
            layout: 'vertical',
          }}
        />
      </Spin>
    </Modal>
  );
}

export default ComponentSettingsModal;
