import { ReactNode, useEffect } from "react";
import { ICalcCellProps } from "../interfaces";
import { ComponentWrapper, DefaultDataDisplayCell } from "../dataCell";
import { useActualContextExecution } from "@/hooks";
import { useDataContextOrUndefined } from "@/providers/dataContextProvider/contexts";
import { isDefined, isNullOrWhiteSpace } from "@/utils";
import { standardCellComponentTypes } from "@/providers/datatableColumnsConfigurator/models";

const CalcCell = <D extends object = object, V = unknown>(props: ICalcCellProps<D, V>): ReactNode => {
  const { columnConfig, propertyMeta, row, calcExpression } = props;
  const customComponent = columnConfig.displayComponent;
  const ctx = useDataContextOrUndefined();

  const calcVal = useActualContextExecution(calcExpression, undefined, undefined);
  const ctxVal = ctx?.getFieldValue(columnConfig.propertyName ?? 'data');
  const val = isNullOrWhiteSpace(calcExpression) ? ctxVal : calcVal;

  useEffect(() => {
    if (!isNullOrWhiteSpace(calcExpression) && ctxVal !== val) {
      ctx?.setFieldValue((columnConfig.propertyName ?? 'data') as "", val as never);
    }
  }, [calcExpression, val, ctxVal, columnConfig.propertyName, ctx]);

  return isDefined(customComponent) && customComponent.type !== standardCellComponentTypes.defaultDisplay
    ? (
      <ComponentWrapper
        context={ctx?.id}
        propertyMeta={propertyMeta}
        columnConfig={columnConfig}
        customComponent={customComponent}
        defaultRow={row?.original}
        readOnly={true}
      />
    )
    : <DefaultDataDisplayCell {...props} value={val} />;
};

export default CalcCell;
