import { CaretRightOutlined } from '@ant-design/icons';
import { JsonLogicResult, JsonLogicTree } from '@react-awesome-query-builder/antd';
import { Button, Collapse, Modal, Space } from 'antd';
import { FC, useMemo, useState } from 'react';
import { useMedia } from 'react-use';
import { CodeEditor } from '@/components/codeEditor/codeEditor';
import { IQueryBuilderFieldProps } from './models';
import { useStyles } from './styles/styles';
import { QueryBuilder } from '@/components/queryBuilder';
import { Show } from '@/components/show';
import { isDefined } from '@/utils/nullables';
import { jsonSafeParse } from '@/utils/object';

const JSON_PANEL = "json";

const QueryBuilderField: FC<IQueryBuilderFieldProps> = (props) => {
  const { styles } = useStyles();
  const [modalVisible, setModalVisible] = useState(false);
  const [jsonLogicResult, setJsonLogicResult] = useState<JsonLogicResult | undefined>(undefined);
  const [jsonExpanded, setJsonExpanded] = useState(props.jsonExpanded ?? false);
  const isSmall = useMedia('(max-width: 480px)');

  const { readOnly = false, value, valueFormat, onChange } = props;

  const objectValue = useMemo<object | undefined>(() => {
    return typeof (value) === "string"
      ? jsonSafeParse<JsonLogicTree>(value)
      : value ?? undefined;
  }, [value]);

  const onOkClick = (): void => {
    if (isDefined(jsonLogicResult)) {
      if (isDefined(jsonLogicResult.errors) && jsonLogicResult.errors.length > 0) {
        // show errors
        return;
      }

      if (isDefined(onChange)) {
        const newValue = isDefined(jsonLogicResult.logic)
          ? valueFormat === 'object'
            ? jsonLogicResult.logic
            : JSON.stringify(jsonLogicResult.logic)
          : null;

        onChange(newValue);
      }
    }
    setModalVisible(false);
  };

  const handleChange = (result: JsonLogicResult): void => {
    if (result !== jsonLogicResult) setJsonLogicResult(result);
  };

  const onExpandClick = (): void => {
    setJsonExpanded(!jsonExpanded);
  };

  const hasValue = isDefined(objectValue);

  return (
    <div className={styles.shaQueryBuilderMarginTop8}>
      <Collapse
        className={styles.shaQueryBuilderField}
        activeKey={jsonExpanded ? JSON_PANEL : ""}
        expandIconPlacement="end"
        bordered={false}
        ghost={true}
        expandIcon={({ isActive = false }) =>
          isActive ? (
            <span onClick={onExpandClick}>
              hide json <CaretRightOutlined rotate={90} />
            </span>
          ) : (
            <span onClick={onExpandClick}>
              show json <CaretRightOutlined rotate={0} />
            </span>
          )}
        items={[
          {
            key: JSON_PANEL,
            label: (
              <Space>
                <Button
                  type={readOnly ? 'default' : 'primary'}
                  onClick={(e) => {
                    e.preventDefault();
                    setModalVisible(true);
                  }}
                  size="small"
                >
                  {`Query Builder ${hasValue ? '(applied)' : ''}`.trim()}
                </Button>

                <Show when={hasValue && !readOnly}>
                  <Button
                    type="primary"
                    size="small"
                    danger
                    onClick={() => {
                      if (isDefined(onChange)) onChange(null);
                    }}
                  >
                    Clear
                  </Button>
                </Show>
              </Space>
            ),
            children: jsonExpanded
              ? (
                <CodeEditor
                  readOnly={true}
                  value={isDefined(objectValue) ? JSON.stringify(objectValue, null, 2) : ""}
                  language="javascript"
                  style={{ marginTop: 8 }}
                />
              )
              : undefined,
          },
        ]}
      >
      </Collapse>
      <Modal
        open={modalVisible}
        width={isSmall ? '90%' : '60%'}
        title="Query Builder"
        onOk={onOkClick}
        okButtonProps={{ hidden: readOnly }}
        onCancel={() => setModalVisible(false)}
        cancelText={readOnly ? 'Close' : undefined}
        destroyOnHidden
      >
        <h4>Here you can create your own filter using the query builder below</h4>

        <QueryBuilder value={objectValue} onChange={handleChange} readOnly={readOnly} />
      </Modal>
    </div>
  );
};

export default QueryBuilderField;
