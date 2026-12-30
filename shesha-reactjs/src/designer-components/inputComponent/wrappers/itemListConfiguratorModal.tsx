import { IItemListConfiguratorModalSettingsInputProps } from '@/designer-components/settingsInput/interfaces';
import { useCallback } from 'react';
import { FCUnwrapped, FormMarkup } from '@/providers/form/models';
import { ItemListConfiguratorModal } from '@/designer-components/itemListConfigurator/itemListConfiguratorModal';
import { Alert } from 'antd';
import { getFirstNonEmptyStringPropertyOrUndefined, getStringPropertyOrUndefined } from '@/utils/object';
import { ListItemWithId } from '@/components/listEditor/models';

import { isDefined } from '@/utils/nullables';

const EMPTY_VALUE: ListItemWithId[] = [];

export const ItemListConfiguratorModalWrapper: FCUnwrapped<IItemListConfiguratorModalSettingsInputProps> = (props) => {
  const { value, onChange, readOnly, size, onAddNewItem, listItemSettingsMarkup, buttonText, buttonTextReadOnly, modalSettings, modalReadonlySettings } = props;
  const activeModalSettings = readOnly === true ? modalReadonlySettings : modalSettings;
  const settingsMarkupFactory = useCallback((): FormMarkup => ({
    components: listItemSettingsMarkup ?? [],
    formSettings: {
      colon: false,
      layout: 'vertical',
      labelCol: { span: 24 },
      wrapperCol: { span: 24 },
    },
  }), [listItemSettingsMarkup]);
  return (
    <ItemListConfiguratorModal
      value={value ?? EMPTY_VALUE}
      onChange={onChange}
      readOnly={readOnly ?? false}
      initNewItem={onAddNewItem}
      size={size}
      settingsMarkupFactory={settingsMarkupFactory}
      itemRenderer={({ item }) => ({
        ...item,
        label: getFirstNonEmptyStringPropertyOrUndefined(item, ["title", "label", "name"]) ?? "",
        description: getStringPropertyOrUndefined(item, "tooltip"),
      })}
      buttonText={readOnly === true ? buttonTextReadOnly : buttonText}
      modalSettings={{
        title: activeModalSettings?.title,
        header: isDefined(activeModalSettings) ? <Alert title={activeModalSettings.header} /> : undefined,
      }}
    />
  );
};
