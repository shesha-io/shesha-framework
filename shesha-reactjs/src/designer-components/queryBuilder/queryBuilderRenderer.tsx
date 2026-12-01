import { JsonLogicFilter } from '@/interfaces/jsonLogic';
import { ConfigurableFormItem } from '@/components/formDesigner/components/formItem';
import QueryBuilderField from './queryBuilderField';
import { FC } from 'react';
import { Alert, Typography } from 'antd';
import { IQueryBuilderComponentPropsUnwrapped } from './interfaces';
import { useForm, useQueryBuilderOrUndefined } from '@/providers';

export const QueryBuilderRenderer: FC<IQueryBuilderComponentPropsUnwrapped> = (props) => {
  const { formMode } = useForm();
  const { fieldsUnavailableHint } = props;

  const queryBuilder = useQueryBuilderOrUndefined();
  const fieldsAvailable = Boolean(queryBuilder);

  if (!fieldsAvailable && formMode === 'designer' && !fieldsUnavailableHint)
    return (
      <Alert
        className="sha-designer-warning"
        title="Fields are not available. Wrap Query Builder with a QueryBuilderProvider/MetadataProvider or specify `Entity`"
        type="warning"
      />
    );

  return !fieldsAvailable && fieldsUnavailableHint ? (
    <ConfigurableFormItem model={props}>
      <Typography.Text type="secondary">{fieldsUnavailableHint}</Typography.Text>
    </ConfigurableFormItem>
  ) : (
    <ConfigurableFormItem<JsonLogicFilter> model={props}>
      {(value, onChange) => {
        return (
          <QueryBuilderField
            value={value ?? undefined}
            onChange={onChange}
            jsonExpanded={props.jsonExpanded}
            readOnly={props.readOnly}
            showJsonTestingTools={props.showJsonTestingTools === true || formMode === 'designer'}
          />
        );
      }}
    </ConfigurableFormItem>
  );
};
