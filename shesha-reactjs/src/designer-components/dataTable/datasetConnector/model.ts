import { IConfigurableFormComponent } from "@/providers";
import { ICrudContext } from "@/providers/crudContext/contexts";

export interface IDatasetConnectorRegisterCrud {
  registerCrud: (payload: ICrudContext) => void;
}

export interface IDatasetConnectorRegisterActionsPayload {
  create: () => Promise<void>;
  edit: () => Promise<void>;
  delete: () => Promise<void>;
  cancel: () => Promise<void>;
  save: () => Promise<void>;
  reset: () => Promise<void>;
}

export interface IDatasetConnectorRegisterActions {
  registerActions: (payload: IDatasetConnectorRegisterActionsPayload) => void;
}

interface IDatasetConnectorProps {
  datasetId?: string;
  components: IConfigurableFormComponent[]; // Only important for fluent API
}

export interface IDatasetConnectorComponentProps extends IConfigurableFormComponent, IDatasetConnectorProps { };

