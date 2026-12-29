import ComponentsContainer from "@/components/formDesigner/containers/componentsContainer";
import { FormItemProvider, useShaFormInstance } from "@/providers";
import { FC, ReactNode, useCallback, useEffect, useMemo, useRef } from "react";
import { IDatasetConnectorComponentProps, IDatasetConnectorRegisterActions, IDatasetConnectorInnerProps, useDataSetConnectorComponents } from "./model";
import { useDataset } from "@/providers/datasetManager/hooks";
import { DEFAULT_FORM_SETTINGS } from "@/providers";
import { useDataListCrud } from "@/providers/dataListCrudContext";
import { isCalculatedColumn, ITableCalculatedColumn, ITableRowData } from "@/providers/dataTable/interfaces";
import { isDefined, isNullOrWhiteSpace } from "@/utils";
import { ICrudContext } from "@/providers/crudContext/contexts";
import { CrudProvider } from "@/providers/crudContext";
import { useActualContextExecution } from "@/hooks";
import { IDataContextProviderActionsContext, IDataContextProviderStateContext, useDataContextOrUndefined } from "@/providers/dataContextProvider/contexts";
import { useDatasetInstanceSubscription } from "@/providers/dataTable/hooks";
import { IDatasetInstance } from "@/providers/dataTable/models";

const CalcColumnsExcutor = (props: { column: ITableCalculatedColumn; context: (IDataContextProviderStateContext & IDataContextProviderActionsContext<object>) }): ReactNode => {
  const { propertyName, calcExpression } = props.column;
  const shaForm = useShaFormInstance<ITableRowData>();
  const calcVal = useActualContextExecution(calcExpression, undefined, undefined);
  const ctxVal = shaForm.getFieldsValue()[propertyName ?? 'data'];
  const val = isNullOrWhiteSpace(calcExpression) ? ctxVal : calcVal;

  useEffect(() => {
    if (!isNullOrWhiteSpace(calcExpression) && ctxVal !== val)
      shaForm.setFieldsValue({ [propertyName ?? 'data']: val });
  }, [calcExpression, val, ctxVal, propertyName, shaForm]);

  return null;
};

// Inner component rendered inside DataListCrudProvider.
// Captures the CRUD context from the provider and renders the configured form
// components (root container) so they can read/write the selected row's data.
const DatasetConnectorInner: FC<IDatasetConnectorInnerProps> = ({ registerCrud, calculatedColumns }) => {
  const crud = useDataListCrud();
  // Expose the CRUD context to the parent on every change so it can drive mode switches.
  useEffect(() => registerCrud(crud), [crud, registerCrud]);

  const ctx = useDataContextOrUndefined();

  return (
    <FormItemProvider namePrefix="">
      {isDefined(ctx) && calculatedColumns.map((col) => <CalcColumnsExcutor key={col.propertyName} column={col} context={ctx} />)}
      <ComponentsContainer containerId="root" />
    </FormItemProvider>
  );
};

// Connects a dataset (data source) to a generated form. It wraps the
// configured form components in a CRUD provider whose data source is the
// currently selected dataset row, and exposes CRUD actions (create/edit/save/...)
// back to the parent via registerActions.
export const DatasetConnector: FC<IDatasetConnectorComponentProps & IDatasetConnectorRegisterActions> = (props) => {
  const { id, datasetId, registerActions } = props;
  // Dataset store provides the selected row, model metadata and CRUD callbacks.
  const store = useDataset<ITableRowData>(datasetId);
  useDatasetInstanceSubscription(store as IDatasetInstance | undefined, 'crud');

  const flatComponents = useDataSetConnectorComponents(id);
  const calculatedColumns = useMemo(() => store?.columns.filter((x) => isCalculatedColumn(x)) ?? [], [store]);

  // Holds the latest CRUD context so action callbacks can reach it.
  const crudRef = useRef<ICrudContext | undefined>(undefined);
  const setCrud = useCallback((crud: ICrudContext | undefined) => crudRef.current = crud, []);

  // Row selected in the dataset; undefined means "create new" mode.
  const selectedRow = store?.selectedRow;
  const actions = store?.crudActions;

  // Data source callbacks delegating to the dataset's own create/update/delete handlers.
  const creater = useMemo(() => isDefined(actions?.creater) ? (data: ITableRowData) => actions.creater!(data) : undefined, [actions]);
  const updater = useMemo(() => isDefined(selectedRow) && isDefined(actions?.updater)
    ? (data: ITableRowData) => {
      const preparedData = { ...data };
      calculatedColumns.forEach((col) => {
        if (!isNullOrWhiteSpace(col.propertyName)) delete preparedData[col.propertyName];
      });
      return actions.updater!(selectedRow.index ?? 0, preparedData);
    }
    : undefined,
  [actions, calculatedColumns, selectedRow]);
  const deleter = useMemo(() => isDefined(selectedRow) && isDefined(actions?.deleter)
    ? () => actions.deleter!(selectedRow.index ?? 0, selectedRow.row)
    : undefined,
  [actions, selectedRow]);

  // Flag: a "create" was requested while the CRUD provider wasn't ready yet,
  // so it must switch to 'create' mode once it registers.
  const defferedAdd = useRef<boolean>(false);

  // Starts "add new" mode. When a row is currently selected, clearing the
  // selection causes the provider to remount; the defferedAdd flag tells
  // registerCrudInner to switch it into 'create' mode once it registers.
  // When nothing is selected the provider is already mounted, so we can
  // switch mode directly.
  const create = useMemo(() => (): Promise<void> => {
    if (isDefined(selectedRow)) {
      store?.clearSelectedRow();
      defferedAdd.current = true;
    } else {
      crudRef.current?.switchMode('create');
    }
    return Promise.resolve();
  }, [selectedRow, store]);

  // Switch the form into update mode for the selected row.
  const edit = useMemo(() => (): Promise<void> => {
    crudRef.current?.switchMode('update');
    return Promise.resolve();
  }, []);

  // Switch back to read mode without saving.
  const cancel = useMemo(() => (): Promise<void> => {
    crudRef.current?.switchMode('read');
    return Promise.resolve();
  }, []);

  // Persists the form data. In 'create' mode it calls performCreate() and
  // then resets the form once the new row is saved (reset returns the CRUD
  // context to its initial 'read' state with cleared values).
  // In any other mode it calls performUpdate() to save changes to the
  // currently selected row. Returns a resolved promise when no CRUD
  // context is available yet.
  const save = useMemo(() => (): Promise<void> => {
    // Capture the context once: the provider may remount (new selected row) while
    // performCreate is pending, and crudRef.current would then point to the new row's context.
    const crud = crudRef.current;
    return crud?.mode === 'create'
      ? crud.performCreate().then(() => {
        crudRef.current?.switchMode('read');
        return crud.reset();
      })
      : crud?.performUpdate() ?? Promise.resolve();
  }, []);

  // Reset the form to its initial values.
  const reset = useMemo(() => (): Promise<void> => {
    return crudRef.current?.reset() ?? Promise.resolve();
  }, []);

  // Delete the selected row via the dataset's deleter.
  const delete_ = useMemo(() => (): Promise<void> => {
    return crudRef.current?.performDelete() ?? Promise.resolve();
  }, []);

  // Called by the inner component whenever the CRUD context is (re)created.
  // Registers the action callbacks with the parent and applies a deferred
  // "create" request if one was made before the provider was ready.
  const registerCrudInner = useCallback((payload: ICrudContext) => {
    if (crudRef.current !== payload) {
      setCrud(payload);
      registerActions({ create, edit, cancel, save, reset, delete: delete_ });
      if (defferedAdd.current) {
        crudRef.current?.switchMode('create');
        defferedAdd.current = false;
      }
    }
  }, [setCrud, registerActions, create, edit, cancel, save, reset, delete_]);

  return (
    // key on the selected row index forces the provider to re-initialize
    // (data + mode) whenever a different row is selected.
    <CrudProvider
      key={store?.selectedRow?.index}
      dataset={store}
      isNewObject={!isDefined(store?.selectedRow)}
      data={store?.selectedRow?.row ?? {} as ITableRowData}
      allowEdit={true}
      creater={creater}
      updater={updater}
      allowDelete={true}
      deleter={deleter}
      mode="read"
      allowChangeMode={true}
      autoSave={false}
      editorComponents={flatComponents}
      displayComponents={flatComponents}
      // formFlatMarkup={flatComponents}
      formSettings={DEFAULT_FORM_SETTINGS}
    >
      <DatasetConnectorInner registerCrud={registerCrudInner} calculatedColumns={calculatedColumns} />
    </CrudProvider>
  );
};
