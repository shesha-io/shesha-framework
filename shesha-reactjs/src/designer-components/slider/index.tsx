import { Slider } from 'antd';
import { ConfigurableFormItem } from '@/components/formDesigner/components/formItem';
import { useFormData } from '@/providers';
import { getStyle } from '@/providers/form/utils';
import { SlidersFilled } from '@ant-design/icons';
import { ISliderComponentProps, ISliderComponentPropsV0, SliderComponentDefinition } from './interfaces';
import { getSettings } from './settingsForm';
import { useStyles } from './styles';
import { DataTypes } from '@/interfaces';
import { NumberFormats } from '@/interfaces/dataTypes';
import { isDefined, isNotNullOrWhiteSpace, isNullOrWhiteSpace } from '@/utils/nullables';

const SliderComponent: SliderComponentDefinition = {
  themeGroup: 'input',
  type: 'slider',
  name: 'Slider',
  icon: <SlidersFilled />,
  isInput: true,
  isOutput: true,
  canBeJsSetting: true,
  preserveDimensionsInDesigner: true,
  dataTypeSupported: ({ dataType, dataFormat }) => dataType === DataTypes.number && !isNullOrWhiteSpace(dataFormat) && [NumberFormats.int64, NumberFormats.int32].includes(dataFormat),
  Factory: ({ model }) => {
    const { data: formData } = useFormData();
    const { styles } = useStyles();

    return (
      <div className={styles.sliderWrapper}>
        <ConfigurableFormItem<number> model={model}>
          {(value, onChange) => (
            <Slider
              range={false}
              className="sha-slider"
              {...(isDefined(model.min) ? { min: model.min } : {})}
              {...(isDefined(model.max) ? { max: model.max } : {})}
              onChange={(newValue) => onChange(newValue)}
              {...(isDefined(value) ? { value } : {})}
              style={{ ...(!(model.enableStyleOnReadonly === true) && model.readOnly === true
                ? {} : getStyle(model.style, formData)), ...(model.readOnly === true
                ? { pointerEvents: 'none' } : {}) }}
            />
          )}
        </ConfigurableFormItem>
      </div>
    );
  },
  initModel: (model) => {
    return {
      ...model,
      label: 'Slider',
    };
  },
  settingsFormMarkup: getSettings,
  linkToModelMetadata: (model, propMetadata) => ({ ...model, min: propMetadata.min ?? undefined, max: propMetadata.max ?? undefined }),

  migrator: (m) =>
    m.add<ISliderComponentPropsV0>(0, (prev) => ({ ...prev }))
      .add<ISliderComponentProps>(1, (prev) => ({
        ...prev,
        min: isNotNullOrWhiteSpace(prev.min) && prev.min !== '' ? parseInt(prev.min, 10) : undefined,
        max: isNotNullOrWhiteSpace(prev.max) && prev.max !== '' ? parseInt(prev.max, 10) : undefined,
      })),
};

export default SliderComponent;
