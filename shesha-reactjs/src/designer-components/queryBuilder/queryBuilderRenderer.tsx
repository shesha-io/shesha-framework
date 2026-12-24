import { ConfigurableFormItem } from '@/components/formDesigner/components/formItem';
import QueryBuilderField from './queryBuilderField';
import { FC } from 'react';
import { Alert, Typography } from 'antd';
import { IQueryBuilderComponentPropsUnwrapped } from './interfaces';
import { useForm, useQueryBuilderOrUndefined } from '@/providers';
import { isNullOrWhiteSpace } from '@/utils';

export const QueryBuilderRenderer: FC<IQueryBuilderComponentPropsUnwrapped> = (props) => {
  const { formMode } = useForm();
  const { fieldsUnavailableHint, valueFormat = 'object' } = props;

  const queryBuilder = useQueryBuilderOrUndefined();
  const fieldsAvailable = Boolean(queryBuilder);

  if (!fieldsAvailable && formMode === 'designer' && isNullOrWhiteSpace(fieldsUnavailableHint))
    return (
      <Alert
        className="sha-designer-warning"
        title="Fields are not available. Wrap Query Builder with a QueryBuilderProvider/MetadataProvider or specify `Entity`"
        type="warning"
      />
    );

  return !fieldsAvailable && !isNullOrWhiteSpace(fieldsUnavailableHint) ? (
    <ConfigurableFormItem model={props}>
      <Typography.Text type="secondary">{fieldsUnavailableHint}</Typography.Text>
    </ConfigurableFormItem>
  ) : (
    <ConfigurableFormItem<object | string> model={props}>
      {(value, onChange) => {
        return (
          <QueryBuilderField
            value={value ?? undefined}
            onChange={onChange}
            valueFormat={valueFormat}
            jsonExpanded={props.jsonExpanded}
            readOnly={props.readOnly}
          />
        );
      }}
    </ConfigurableFormItem>
  );
};
