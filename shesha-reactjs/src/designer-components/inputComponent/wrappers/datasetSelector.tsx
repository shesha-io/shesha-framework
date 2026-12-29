import { IDatasetSelectorSettingsInputProps } from '@/designer-components/settingsInput/interfaces';
import { FCUnwrapped } from '@/providers/form/models';
import { DatasetSelector } from '@/designer-components/datasetSelector';

export const DatasetSelectorWrapper: FCUnwrapped<IDatasetSelectorSettingsInputProps> = (props) => {
  const { value, readOnly, onChange } = props;
  return <DatasetSelector value={value} onChange={onChange} readOnly={readOnly} size={props.size} />;
};
