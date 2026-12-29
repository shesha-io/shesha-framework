import { ReactNode, useEffect } from "react";
import { ICalcCellProps } from "../interfaces";
import { ComponentWrapper, DefaultDataDisplayCell } from "../dataCell";
import { useActualContextExecution } from "@/hooks";
import { isDefined } from "@/utils";
import { standardCellComponentTypes } from "@/providers/datatableColumnsConfigurator/models";
import { useShaFormInstance } from "@/providers";
import { ITableRowData } from "@/providers/dataTable/interfaces";

const notEvaluated = Symbol('notEvaluated');

const CalcCell = <D extends object = object, V = unknown>(props: ICalcCellProps<D, V>): ReactNode => {
  const { columnConfig, propertyMeta, row, calcExpression } = props;
  const customComponent = columnConfig.displayComponent;
  const shaForm = useShaFormInstance<ITableRowData>();

  const fieldName = columnConfig.propertyName ?? 'data';
  const formValues = shaForm.getFieldsValue();
  const ctxVal = formValues[fieldName];
  const calcVal = useActualContextExecution<unknown>(calcExpression, undefined, notEvaluated, true);
  const val = calcVal === notEvaluated ? ctxVal : calcVal;

  useEffect(() => {
    if (calcVal !== notEvaluated && !Object.is(ctxVal, calcVal))
      shaForm.setFieldsValue({ [fieldName]: calcVal });
  }, [calcVal, ctxVal, fieldName, shaForm]);

  return isDefined(customComponent) && customComponent.type !== standardCellComponentTypes.defaultDisplay
    ? (
      <ComponentWrapper
        propertyMeta={propertyMeta}
        columnConfig={columnConfig}
        customComponent={customComponent}
        defaultRow={row?.original ?? formValues}
        readOnly={customComponent.settings?.editMode === 'editable' ||
          customComponent.settings?.editMode === 'inherited' ||
          customComponent.settings?.editMode === true
          ? true : false}
      />
    )
    : <DefaultDataDisplayCell {...props} value={val} useFormValueFallback={calcVal === notEvaluated} />;
};

export default CalcCell;
