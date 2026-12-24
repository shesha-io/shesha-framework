import { FilterOutlined } from '@ant-design/icons';
import { IQueryBuilderComponentProps, QueryBuilderComponentDefinition } from './interfaces';
import { migrateCustomFunctions, migratePropertyName, migrateReadOnly } from '@/designer-components/_common-migrations/migrateSettings';
import { migrateVisibility } from '@/designer-components/_common-migrations/migrateVisibility';
import { evaluateString } from '@/providers/form/utils';
import { QueryBuilder } from './queryBuilder';
import { getSettings } from './settingsForm';

const QueryBuilderComponent: QueryBuilderComponentDefinition = {
  type: 'queryBuilder',
  name: 'Query Builder',
  icon: <FilterOutlined />,
  isInput: true,
  isOutput: true,
  canBeJsSetting: true,
  calculateModel: (model, allData) => ({
    modelType: typeof model.modelType === 'string' ? evaluateString(model.modelType, { data: allData.data }) : model.modelType,
  }),
  Factory: ({ model, calculatedModel }) => {
    return (
      <QueryBuilder
        {...model}
        modelType={calculatedModel.modelType}
        readOnly={model.readOnly}
      />
    );
  },
  settingsFormMarkup: getSettings,
  migrator: (m) => m
    .add<IQueryBuilderComponentProps>(0, (prev) => migratePropertyName(migrateCustomFunctions(prev)))
    .add<IQueryBuilderComponentProps>(1, (prev) => migrateVisibility(prev))
    .add<IQueryBuilderComponentProps>(2, (prev) => migrateReadOnly(prev))
    .add<IQueryBuilderComponentProps>(3, (prev) => ({ ...prev, valueFormat: prev.valueFormat ?? "object" })),
};

export default QueryBuilderComponent;
