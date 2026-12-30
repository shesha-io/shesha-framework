import { FC } from 'react';
import { Tooltip } from 'antd';
import { useCanvas } from '@/providers';
import CustomDropdown from '@/designer-components/_settings/utils/CustomDropdown';
import { CANVAS_PRESET_SENTINEL, defaultDesignerWidth, getDeviceTypeByWidth, screenSizeOptions } from '@/providers/canvas/utils';

import { isDefined } from '@/utils/nullables';

export const DeviceOptions: FC = () => {
  const { setCanvasWidth, designerWidth } = useCanvas();

  const displayValue = designerWidth === defaultDesignerWidth ? CANVAS_PRESET_SENTINEL : designerWidth;

  return (
    <CustomDropdown
      placeholder="Select a device"
      optionFilterProp="label"
      style={{ width: '120px' }}
      size="small"
      customTooltip='Add a custom screen size e.g "1024px".'
      popupMatchSelectWidth={false}
      onChange={(val) => {
        // The responsive "Canvas" option fills the available space; treat it as desktop.
        if (val === CANVAS_PRESET_SENTINEL || val.includes('%')) {
          setCanvasWidth(defaultDesignerWidth, 'desktop');
          return;
        }
        const value = parseInt(val, 10);
        setCanvasWidth(value, getDeviceTypeByWidth(value));
      }}
      value={displayValue}
      labelRender={({ label, value }) => {
        const option = screenSizeOptions.find((opt) => opt.value === value);
        const Icon = option?.icon;
        return (
          <Tooltip title={value}>
            {isDefined(Icon) ? <Icon /> : null} {Boolean(label) ? label : value}
          </Tooltip>
        );
      }}
      options={screenSizeOptions.map((opt) => ({ ...opt, title: opt.value }))}
    />
  );
};
