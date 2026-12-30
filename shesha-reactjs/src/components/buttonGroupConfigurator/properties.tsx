import { FC, useMemo } from 'react';
import { Empty } from 'antd';
import { useDebouncedCallback } from 'use-debounce';
import { SourceFilesFolderProvider } from '@/providers/sourceFileManager/sourcesFolderProvider';
import { ConfigurableForm } from '@/components/configurableForm';
import { ButtonGroupItemProps } from '@/providers';
import { sheshaStyles } from '@/styles';
import { getGroupSettings } from './itemGroupSettings';
import { getItemSettings } from './itemSettings';
import { useFormBuilderFactory } from '@/form-factory/hooks';
import { isDefined } from '@/utils/nullables';

export interface IButtonGroupPropertiesProps {
  item?: ButtonGroupItemProps;
  onChange?: (item: ButtonGroupItemProps) => void;
  readOnly: boolean;
}

export const ButtonGroupProperties: FC<IButtonGroupPropertiesProps> = ({ item, onChange, readOnly }) => {
  const debouncedSave = useDebouncedCallback(
    (_, values: ButtonGroupItemProps) => {
      if (isDefined(onChange)) {
        onChange(values);
      }
    },
    // delay in ms
    300,
  );

  const fbf = useFormBuilderFactory();

  const editor = useMemo(() => {
    const emptyEditor = null;
    if (!isDefined(item)) return emptyEditor;

    const markup = item.itemType === 'item'
      ? getItemSettings({ fbf })
      : item.itemType === 'group'
        ? getGroupSettings({ fbf })
        : [];
    return (
      <SourceFilesFolderProvider folder={`button-${item.id}`}>
        <ConfigurableForm<ButtonGroupItemProps>
          labelCol={{ span: 24 }}
          wrapperCol={{ span: 24 }}
          mode={readOnly ? 'readonly' : 'edit'}
          markup={markup}
          cacheKey={item.itemType}
          initialValues={item}
          onValuesChange={debouncedSave}
          className={sheshaStyles.verticalSettingsClass}
          isSettingsForm={true}
        />
      </SourceFilesFolderProvider>
    );
  }, [debouncedSave, fbf, item, readOnly]);

  if (!isDefined(item)) {
    return (
      <div>
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={readOnly ? 'Please select a component to view properties' : 'Please select a component to begin editing'} />
      </div>
    );
  }

  return <>{editor}</>;
};
