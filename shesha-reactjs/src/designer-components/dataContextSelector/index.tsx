import { IToolboxComponent } from '@/interfaces';
import { CodeOutlined } from '@ant-design/icons';
import { ConfigurableFormItem } from '@/components/formDesigner/components/formItem';
import { FC, useCallback, useMemo } from 'react';
import { IConfigurableFormComponent } from '@/providers';
import { DataTypes, StringFormats } from '@/interfaces/dataTypes';
import { Select } from 'antd';
import { useDataContextManager } from '@/providers/dataContextManager/hooks';
import { SizeType } from 'antd/lib/config-provider/SizeContext';
import { throwError } from '@/utils/errors';

interface IDataContextSelectorProps<TValue = string> {
  readOnly?: boolean | undefined;
  value?: TValue | null | undefined;
  size?: SizeType | undefined;
  onChange: (value: TValue) => void;
}

const contextNames = {
  pageContext: "page.state",
  formContext: "form.state",
  appContext: "application.state",
  application: "application",

} as Record<string, string>;

const DataContextSelector: FC<IDataContextSelectorProps> = ({ onChange, readOnly, value, size }) => {
  // Use parent DCM because this control usually used in the properties form and has own DCM
  const dcm = useDataContextManager();
  const { getDataContexts } = dcm.getParent() ?? dcm.getRoot() ?? throwError('DataContext not found');
  const dataContexts = getDataContexts('all');

  const onChangeInternal = useCallback((value: string): void => onChange(value), [onChange]);

  const options = useMemo(() => {
    return dataContexts.filter((item) => item.hidden !== true).map((item) => ({ value: item.id, label: contextNames[item.id] ?? item.name }));
  }, [dataContexts]);

  return (
    <Select<string>
      allowClear={true}
      disabled={readOnly ?? false}
      showSearch
      value={value ?? null}
      size={size}
      onChange={onChangeInternal}
      options={options}
    />
  );
};

type IDataContextSelectorComponentProps = IConfigurableFormComponent;

const DataContextSelectorComponent: IToolboxComponent<IDataContextSelectorComponentProps> = {
  type: 'dataContextSelector',
  isInput: true,
  isOutput: true,
  name: 'DataContext selector',
  icon: <CodeOutlined />,
  preserveDimensionsInDesigner: true,
  dataTypeSupported: ({ dataType, dataFormat }) => dataType === DataTypes.string && dataFormat === StringFormats.singleline,
  Factory: ({ model }) => {
    return (
      <ConfigurableFormItem<string> model={{ ...model }}>
        {(value, onChange) => {
          return <DataContextSelector {...model} value={value} onChange={onChange} />;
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

export { DataContextSelector };

export default DataContextSelectorComponent;
