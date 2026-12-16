import { ConfigurableItemFullName, IToolboxComponent } from '@/interfaces';
import { FormMarkup } from '@/providers/form/models';
import { FileSearchOutlined } from '@ant-design/icons';
import { ConfigurableFormItem } from '@/components/formDesigner/components/formItem';
import settingsFormJson from './settingsForm.json';
import { useAvailableConstantsData } from '@/providers/form/utils';
import { IConfigurableItemAutocompleteComponentProps } from './interfaces';
import { useAsyncDeepCompareMemo } from '@/hooks/useAsyncMemo';
import { evaluateDynamicFilters } from '@/utils/datatable';
import { useNestedPropertyMetadatAccessor } from '@/providers';
import { ConfigItemAutocomplete } from '@/components/configurableItemAutocomplete';
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';
import { validateConfigurationItemReference } from './utils';

const settingsForm = settingsFormJson as FormMarkup;

const KNOWN_CI_TYPES = [
  "Shesha.Domain.EntityTypeIdentifier",
  "Shesha.Domain.FormIdentifier",
  "Shesha.Domain.ReferenceListIdentifier",
  "Shesha.Domain.NotificationIdentifier",
  "Shesha.Domain.NotificationChannelIdentifier",
] as const;
type KnownCiTypes = typeof KNOWN_CI_TYPES[number];
const isKnownCiType = (value: string | undefined): value is KnownCiTypes => !isNullOrWhiteSpace(value) && KNOWN_CI_TYPES.includes(value as KnownCiTypes);
const EntityTypeByIdType: Record<typeof KNOWN_CI_TYPES[number], string> = {
  "Shesha.Domain.EntityTypeIdentifier": "Shesha.Domain.EntityConfig",
  "Shesha.Domain.FormIdentifier": "Shesha.Domain.FormConfiguration",
  "Shesha.Domain.ReferenceListIdentifier": "Shesha.Domain.ReferenceList",
  "Shesha.Domain.NotificationIdentifier": "Shesha.Domain.NotificationTypeConfig",
  "Shesha.Domain.NotificationChannelIdentifier": "Shesha.Domain.NotificationChannelConfig",
};

export const ConfigurableItemAutocompleteComponent: IToolboxComponent<IConfigurableItemAutocompleteComponentProps> = {
  type: 'configurableItemAutocomplete',
  name: 'Configurable Item Autocomplete',
  icon: <FileSearchOutlined />,
  isInput: true,
  isOutput: true,
  canBeJsSetting: true,
  preserveDimensionsInDesigner: true,
  dataTypeSupported: ({ dataType, entityType }) => {
    return dataType === "object" && isKnownCiType(entityType);
  },
  linkToModelMetadata: (model, metadata) => ({
    ...model,
    entityType: metadata.dataType === "object" && isKnownCiType(metadata.entityType)
      ? EntityTypeByIdType[metadata.entityType]
      : "",
    mode: 'single',
  }),
  Factory: ({ model }) => {
    const { filter } = model;
    const allData = useAvailableConstantsData();

    const propertyMetadataAccessor = useNestedPropertyMetadatAccessor(model.entityType);
    const evaluatedFilter = useAsyncDeepCompareMemo<object>(async () => {
      if (!isDefined(filter))
        return undefined;

      const response = await evaluateDynamicFilters(
        [{
          id: 'filter',
          name: 'filter',
          expression: filter,
        }],
        [
          {
            match: 'data',
            data: allData.data,
          },
          {
            match: 'globalState',
            data: allData.globalState,
          },
          {
            match: 'pageContext',
            data: { ...allData.pageContext },
          },
        ],
        propertyMetadataAccessor,
      );

      if (response.find((f) => f.unevaluatedExpressions?.length))
        return undefined;

      const expression = response.length > 0
        ? response[0]?.expression
        : undefined;
      if (!expression)
        return undefined;

      return typeof (expression) === 'string'
        ? JSON.parse(expression)
        : expression;
    }, [filter, allData.data, allData.globalState, allData.pageContext]);

    const mode = model.mode ?? 'single';

    return mode === 'single'
      ? (
        <ConfigurableFormItem<ConfigurableItemFullName> model={model}>
          {(value, onChange) => (
            <ConfigItemAutocomplete
              entityType={model.entityType}
              readOnly={model.readOnly}
              value={value ?? undefined}
              onChange={onChange}
              mode={mode}
              filter={evaluatedFilter}
            />
          )}
        </ConfigurableFormItem>
      )
      : (
        <ConfigurableFormItem<ConfigurableItemFullName[]> model={model}>
          {(value, onChange) => (
            <ConfigItemAutocomplete
              entityType={model.entityType}
              readOnly={model.readOnly}
              value={value ?? undefined}
              onChange={onChange}
              mode={mode}
              filter={evaluatedFilter}
            />
          )}
        </ConfigurableFormItem>
      );
  },
  actualModelPropertyFilter: (name) => name !== 'filter',
  settingsFormMarkup: settingsForm,
  getExtraValidationRules: (model, context) => {
    if (!isDefined(context))
      return [];

    return [
      {
        validator: async (_rule, value: ConfigurableItemFullName | ConfigurableItemFullName[]): Promise<void> => {
          await validateConfigurationItemReference(model.entityType, value, context);
        },
      },
    ];
  },
  getFieldsToFetch: (propertyName) => {
    return !isNullOrWhiteSpace(propertyName)
      ? [`${propertyName}.module`, `${propertyName}.name`]
      : [];
  },
  migrator: (m) => m
    .add<IConfigurableItemAutocompleteComponentProps>(0, (prev) => ({
      ...prev,
      entityType: '',
      mode: 'single',
    })),
};
