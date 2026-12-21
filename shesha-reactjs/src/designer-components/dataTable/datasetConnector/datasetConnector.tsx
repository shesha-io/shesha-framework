import ComponentsContainer from "@/components/formDesigner/containers/componentsContainer";
import { FormItemProvider, useFormDesignerComponents } from "@/providers";
import { FC, useCallback, useEffect, useMemo, useRef } from "react";
import { IDatasetConnectorComponentProps, IDatasetConnectorRegisterActions, IDatasetConnectorRegisterCrud } from "./model";
import { useDataset } from "@/providers/datasetManager/hooks";
import { DEFAULT_FORM_SETTINGS, MetadataProvider } from "@/providers";
import { DataListCrudProvider, useDataListCrud } from "@/providers/dataListCrudContext";
import { componentsTreeToFlatStructure } from "@/providers/form/utils";
import { IContainerComponentProps } from "@/interfaces";
import { ITableRowData } from "@/providers/dataTable/interfaces";
import { isDefined } from "@/utils";
import { ICrudContext } from "@/providers/crudContext/contexts";

// Inner component rendered inside DataListCrudProvider.
// Captures the CRUD context from the provider and renders the configured form
// components (root container) so they can read/write the selected row's data.
const DatasetConnectorInner: FC<IDatasetConnectorRegisterCrud> = ({ registerCrud }) => {
  const crud = useDataListCrud();
  // Expose the CRUD context to the parent on every change so it can drive mode switches.
  useEffect(() => registerCrud(crud), [crud, registerCrud]);
  return <FormItemProvider namePrefix=""><ComponentsContainer containerId="root" /></FormItemProvider>;
};

// Connects a dataset (data source) to a generated form. It wraps the
// configured form components in a CRUD provider whose data source is the
// currently selected dataset row, and exposes CRUD actions (create/edit/save/...)
// back to the parent via registerActions.
export const DatasetConnector: FC<IDatasetConnectorComponentProps & IDatasetConnectorRegisterActions> = (props) => {
  const { id, datasetId, components, registerActions } = props;
  // Dataset store provides the selected row, model metadata and CRUD callbacks.
  const store = useDataset(datasetId);

  // Holds the latest CRUD context so action callbacks can reach it.
  const crudRef = useRef<ICrudContext | undefined>(undefined);
  const setCrud = useCallback((crud: ICrudContext | undefined) => crudRef.current = crud, []);

  const toolboxComponents = useFormDesignerComponents();
  // Flatten the component tree (wrapped in a synthetic root container) into the
  // flat markup format expected by the form renderer.
  const flatComponents = useMemo(() => {
    const wrap: IContainerComponentProps = { type: 'container', components: components, id: id, parentId: 'root' };
    return componentsTreeToFlatStructure(toolboxComponents, [wrap]);
  }, [components, toolboxComponents, id]);

  // Row selected in the dataset; undefined means "create new" mode.
  const selectedRow = store?.selectedRow;
  const actions = store?.crudActions;

  // Data source callbacks delegating to the dataset's own create/update/delete handlers.
  const creater = useMemo(() => isDefined(actions?.creater) ? (data: ITableRowData) => actions.creater!(data) : undefined, [actions]);
  const updater = useMemo(() => isDefined(selectedRow) && isDefined(actions?.updater)
    ? (data: ITableRowData) => actions.updater!(selectedRow.index ?? 0, data)
    : undefined,
  [actions, selectedRow]);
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
    return crudRef.current?.mode === 'create'
      ? crudRef.current.performCreate().then(() => crudRef.current?.reset())
      : crudRef.current?.performUpdate() ?? Promise.resolve();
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

  // Provide entity metadata (for field lookups) and a CRUD context bound to
  // the selected dataset row, then render the configured form components.
  return (
    // key on the selected row index forces the provider to re-initialize
    // (data + mode) whenever a different row is selected.
    <MetadataProvider modelType={store?.modelType} id="connector">
      <DataListCrudProvider
        key={store?.selectedRow?.index}
        isNewObject={isDefined(store?.selectedRow)}
        data={store?.selectedRow?.row}
        allowEdit={true}
        creater={creater}
        updater={updater}
        allowDelete={true}
        deleter={deleter}
        mode="read"
        allowChangeMode={true}
        autoSave={false}
        formFlatMarkup={flatComponents}
        formSettings={DEFAULT_FORM_SETTINGS}
      >
        <DatasetConnectorInner registerCrud={registerCrudInner} />
      </DataListCrudProvider>
    </MetadataProvider>
  );
};
