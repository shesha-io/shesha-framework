/* eslint-disable react-hooks/immutability */
import { IConfigurableFormComponent, IFlatComponentsStructure } from "@/providers";
import { ICrudContext } from "@/providers/crudContext/contexts";
import { ITableCalculatedColumn } from "@/providers/dataTable/interfaces";
import { useChildComponents, useChildComponentsFull } from "@/providers/form/providers/formMarkupProvider";
import { useMemo } from "react";

export interface IDatasetConnectorInnerProps {
  registerCrud: (payload: ICrudContext) => void;
  calculatedColumns: ITableCalculatedColumn[];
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

export const useDataSetConnectorComponents = (id: string): IFlatComponentsStructure => {
  const components = useChildComponents(id);
  const flatComponents = useChildComponentsFull(id);
  const result = useMemo(() => {
    flatComponents.parents[id] = 'root';
    flatComponents.componentRelations['root'] = [id];
    flatComponents.allComponents[id] = { type: 'container', components: components, id: id, parentId: 'root' };
    return flatComponents;
  }, [components, flatComponents, id]);
  return result;
};

