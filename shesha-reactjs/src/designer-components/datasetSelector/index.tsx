import { IToolboxComponent } from '@/interfaces';
import { CodeOutlined } from '@ant-design/icons';
import { ConfigurableFormItem } from '@/components/formDesigner/components/formItem';
import { FC } from 'react';
import { IConfigurableFormComponent } from '@/providers';
import { DataTypes, StringFormats } from '@/interfaces/dataTypes';
import { Select } from 'antd';
import { SizeType } from 'antd/lib/config-provider/SizeContext';
import { isDefined } from '@/utils';
import { useDatasetManagerOrUndefined } from '@/providers/datasetManager/hooks';
import { DefaultOptionType } from 'antd/es/select';

export interface IDataContextSelectorProps<TValue = string> {
  readOnly?: boolean | undefined;
  value?: TValue | null | undefined;
  size?: SizeType | undefined;
  onChange: ((value: TValue | null | undefined) => void) | undefined;
}
export const DatasetSelector: FC<IDataContextSelectorProps> = (props) => {
  const datasets = useDatasetManagerOrUndefined()?.getDatasets() ?? [];

  const onChange = (value: string): void => {
    props.onChange?.(value);
  };

  const options: DefaultOptionType[] = [];
  datasets.forEach((dataset) => {
    if (isDefined(dataset))
      options.push({ value: dataset.id, label: dataset.name });
  });

  return (
    <Select<string>
      allowClear={true}
      disabled={props.readOnly ?? false}
      showSearch
      value={props.value ?? null}
      size={props.size}
      onChange={onChange}
      options={options}
    />
  );
};

type IDataContextSelectorComponentProps = IConfigurableFormComponent;

const DatasetSelectorComponent: IToolboxComponent<IDataContextSelectorComponentProps> = {
  type: 'datasetSelector',
  isInput: true,
  isOutput: true,
  name: 'Dataset selector',
  icon: <CodeOutlined />,
  preserveDimensionsInDesigner: true,
  dataTypeSupported: ({ dataType, dataFormat }) => dataType === DataTypes.string && dataFormat === StringFormats.singleline,
  Factory: ({ model }) => {
    return (
      <ConfigurableFormItem<string> model={{ ...model }}>
        {(value, onChange) => {
          return <DatasetSelector {...model} value={value} onChange={onChange} />;
        }}
      </ConfigurableFormItem>
    );
  },
  initModel: (model) => ({
    ...model,
  }),
  linkToModelMetadata: (model): IDataContextSelectorComponentProps => {
    return {
      ...model,
    };
  },
};

export default DatasetSelectorComponent;
