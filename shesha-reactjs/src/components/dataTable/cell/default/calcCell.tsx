import { ReactNode, useEffect } from "react";
import { ICalcCellProps } from "../interfaces";
import { ComponentWrapper, DefaultDataDisplayCell } from "../dataCell";
import { useActualContextExecution } from "@/hooks";
import { isDefined, isNullOrWhiteSpace } from "@/utils";
import { standardCellComponentTypes } from "@/providers/datatableColumnsConfigurator/models";
import { useShaFormInstance } from "@/providers";
import { ITableRowData } from "@/providers/dataTable/interfaces";

const CalcCell = <D extends object = object, V = unknown>(props: ICalcCellProps<D, V>): ReactNode => {
  const { columnConfig, propertyMeta, row, calcExpression } = props;
  const customComponent = columnConfig.displayComponent;
  const shaForm = useShaFormInstance<ITableRowData>();

  // const ctx = useDataContextOrUndefined();

  const calcVal = useActualContextExecution(calcExpression, undefined, undefined);
  const ctxVal = shaForm.getFieldsValue()[columnConfig.propertyName ?? 'data'];
  const val = isNullOrWhiteSpace(calcExpression) ? ctxVal : calcVal;

  useEffect(() => {
    if (!isNullOrWhiteSpace(calcExpression) && ctxVal !== val) {
      shaForm.setFieldsValue({ [columnConfig.propertyName ?? 'data']: val });
      // ctx?.setFieldValue((columnConfig.propertyName ?? 'data') as "", val as never);
    }
  }, [calcExpression, val, ctxVal, columnConfig.propertyName, shaForm]);

  return isDefined(customComponent) && customComponent.type !== standardCellComponentTypes.defaultDisplay
    ? (
      <ComponentWrapper
        propertyMeta={propertyMeta}
        columnConfig={columnConfig}
        customComponent={customComponent}
        defaultRow={row.original}
        readOnly={customComponent.settings?.editMode === 'editable' ||
          customComponent.settings?.editMode === 'inherited' ||
          customComponent.settings?.editMode === true
          ? true : false}
      />
    )
    : <DefaultDataDisplayCell {...props} value={val} />;
};

export default CalcCell;
