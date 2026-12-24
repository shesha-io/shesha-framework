import { JsonLogicFilter } from "@/interfaces/jsonLogic";
import { IEntityTypeIdentifier } from "@/providers/sheshaApplication/publicApi/entities/models";
import { JsonLogicTree } from "@react-awesome-query-builder/antd";

export interface IQueryBuilderProps {
  jsonExpanded?: boolean | undefined;
  modelType?: string | IEntityTypeIdentifier | undefined;
  fieldsUnavailableHint?: string | undefined;
  value?: JsonLogicFilter | undefined;
  onChange?: ((value: JsonLogicFilter | null) => void) | undefined;
  readOnly?: boolean | undefined;
}

export type QueryBuilderValueFormat = 'string' | 'object';

export interface IQueryBuilderFieldProps {
  jsonExpanded?: boolean | undefined;
  value?: object | string | undefined;
  onChange?: (value: JsonLogicTree | string | null) => void | undefined;
  readOnly?: boolean | undefined;
  valueFormat: QueryBuilderValueFormat;
}
