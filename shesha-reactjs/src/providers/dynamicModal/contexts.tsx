import { ICommonModalProps, IModalInstance } from './models';
import { createNamedContext } from '@/utils/react';

//#region modal provider

export interface IDynamicModalStateContext {
  instances: Record<string, IModalInstance>;
}

export interface IDynamicModalActionsContext {
  open: <TValue extends object = object>(modalProps: ICommonModalProps<TValue>) => void;
  modalExists: (id: string) => boolean;
  createModal: <TValue extends object = object>(modalProps: ICommonModalProps<TValue>) => void;
  removeModal: (id: string) => void;
  closeModal: (id: string) => void;
  removeAllModals: () => void;
}

export const DYNAMIC_MODAL_CONTEXT_INITIAL_STATE: IDynamicModalStateContext = {
  instances: {},
};

export const DynamicModalStateContext = createNamedContext<IDynamicModalStateContext | undefined>(undefined, "DynamicModalStateContext");

export const DynamicModalActionsContext = createNamedContext<IDynamicModalActionsContext | undefined>(undefined, "DynamicModalActionsContext");

//#endregion

//#region modal instance

export const DynamicModalInstanceContext = createNamedContext<IModalInstance | undefined>(
  undefined,
  "DynamicModalInstanceContext",
);

//#endregion

//#region modal renderer

export interface IDynamicModalRendererContext {
  registerChildren: (id: string) => void;
  unregisterChildren: (id: string) => void;
};

export const DynamicModalRendererContext = createNamedContext<IDynamicModalRendererContext | undefined>(
  undefined,
  "DynamicModalRendererContext",
);

//#endregion
