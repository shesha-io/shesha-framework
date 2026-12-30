import { FormAutocomplete } from '@/components/configurableItemAutocomplete/formAutocomplete';
import { FC, useMemo } from 'react';
import {
  Button,
  Col,
  Form,
  Input,
  Row,
} from 'antd';
import { DeleteFilled, PlusOutlined } from '@ant-design/icons';
import { EntityViewConfigurationDto } from '@/apis/modelConfigurations';
import { FormFullName } from '@/providers/form/models';
import { ConfigurableItemFullName } from '@/interfaces';
import { isDefined, isNotNullOrWhiteSpace, isNullOrWhiteSpace } from '@/utils/nullables';
import { nanoid } from '@/utils/uuid';

interface IViewsEditorProps {
  value?: EntityViewConfigurationDto[];
  onChange?: (value: EntityViewConfigurationDto[]) => void;
}

const ViewsEditor: FC<IViewsEditorProps> = (props) => {
  const { value: propsValue = [] } = props;
  const onDeleteClick = (type: string): void => {
    if (isDefined(props.onChange)) props.onChange(propsValue.filter((x) => x.type !== type));
  };

  const onAddClick = (): void => {
    if (isDefined(props.onChange)) {
      const items = [...propsValue];
      items.push({ isStandard: false, type: '', formId: undefined });
      props.onChange(items);
    }
  };

  const onChangeType = (item: EntityViewConfigurationDto, value: string | null): void => {
    item.type = value;
    if (isDefined(props.onChange)) props.onChange([...propsValue]);
  };

  const onChangeForm = (item: EntityViewConfigurationDto, value: ConfigurableItemFullName | undefined): void => {
    item.formId = value;
    if (isDefined(props.onChange)) props.onChange([...propsValue]);
  };

  const allowAdd = useMemo(() => {
    return !isDefined(propsValue.find((v) => !isNotNullOrWhiteSpace(v.type)));
  }, [propsValue]);

  // View rows have no server id and `type` is edited in place, so key by object identity:
  // a WeakMap assigns each row a persistent id once, keeping keys stable across edits.
  const viewKeys = useMemo(() => new WeakMap<EntityViewConfigurationDto, string>(), []);
  const getViewKey = (item: EntityViewConfigurationDto): string => {
    let key = viewKeys.get(item);
    if (key === undefined) {
      key = nanoid();
      viewKeys.set(item, key);
    }
    return key;
  };

  return (
    <div>
      {propsValue.map((item) => (
        <Row className="ant-form-item-row" key={getViewKey(item)}>
          <Col span={6} style={{ textAlign: 'right' }}>
            <div className="ant-form-item-label">
              {item.isStandard === true
                ? <label>{item.type}</label>
                : (
                  <Input
                    value={item.type ?? ""}
                    style={{ textAlign: 'right' }}
                    onChange={(e) => {
                      onChangeType(item, e.target.value);
                    }}
                  />
                )}
            </div>
          </Col>
          <Col span={18}>
            <Row>
              <Col span={22}>
                <FormAutocomplete
                  value={isDefined(item.formId) && isNotNullOrWhiteSpace(item.formId.name) ? item.formId as FormFullName : undefined}
                  onChange={(e) => onChangeForm(item, e ?? undefined)}
                />
              </Col>
              <Col span={2} style={{ textAlign: 'center' }}>
                {
                  !(item.isStandard === true) && (
                    <Button
                      icon={<DeleteFilled color="red" />}
                      onClick={() => {
                        if (!isNullOrWhiteSpace(item.type))
                          onDeleteClick(item.type);
                      }}
                      size="small"
                      danger
                    />
                  )
                }
              </Col>
            </Row>
          </Col>
        </Row>
      ),
      )}
      <Row>
        <Col offset={5} span={8}>
          <Button icon={<PlusOutlined color="green" />} onClick={onAddClick} size="middle" disabled={!allowAdd}>Add</Button>
        </Col>
      </Row>
    </div>
  );
};

export const ViewsEditorComponent: FC<IViewsEditorProps> = (props) => {
  return (
    <Form.Item className="shaViewsEditorForm" name="viewConfigurations" labelCol={{ span: 0 }} wrapperCol={{ span: 24 }}>
      <ViewsEditor {...props} />
    </Form.Item>
  );
};
