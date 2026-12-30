import RefListItemSelectorSettingsModal from '@/components/refListSelectorDisplay/options/modal';
import { IRefListItemSelectorSettingsModalProps } from '@/designer-components/settingsInput/interfaces';
import { FCUnwrapped } from '@/providers/form/models';

import { isDefined } from '@/utils/nullables';

export const RefListItemSelectorSettingsModalWrapper: FCUnwrapped<IRefListItemSelectorSettingsModalProps> = (props) => {
  const { referenceList, value, onChange } = props;
  return (
    <RefListItemSelectorSettingsModal
      {...props}
      value={value}
      onChange={(e) => onChange?.(e)}
      referenceList={isDefined(referenceList) ? { name: referenceList.name, module: referenceList.module ?? null } : undefined}
      readOnly={false}
    />
  );
};
