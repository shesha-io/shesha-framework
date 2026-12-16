import { CodeEditor } from '@/components/codeEditor/codeEditor';
import { FC } from 'react';

type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

interface IQueryBuilderExpressionViewerProps {
  value?: JsonValue | undefined;
}

const QueryBuilderExpressionViewer: FC<IQueryBuilderExpressionViewerProps> = (props) => {
  return (
    <CodeEditor
      readOnly={true}
      value={props.value === undefined ? '' : JSON.stringify(props.value, null, 2)}
      language="json"
      fileName="queryExpression"
      style={{ height: 240, minHeight: 120 }}
    />
  );
};

export default QueryBuilderExpressionViewer;
