import LayerSelectorSettingsModal from '@/components/layerEditor/modal';
import { ILayerSelectorSettingsInputProps } from '@/designer-components/settingsInput/interfaces';
import { FCUnwrapped } from '@/providers/form/models';

import { isDefined } from '@/utils/nullables';

export const LayerSelectorSettingsModalWrapper: FCUnwrapped<ILayerSelectorSettingsInputProps> = (props) => {
  const { value, readOnly, onChange, settings } = props;
  return isDefined(settings)
    ? (
      <LayerSelectorSettingsModal
        value={value}
        onChange={(e) => onChange?.(e)}
        readOnly={readOnly ?? false}
        settings={settings}
      />
    )
    : undefined;
};
