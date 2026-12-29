import { createContext, FC, PropsWithChildren, useContext, useId, useState } from "react";
import { ComponentApiInstance } from "./instance";
import { IComponentApi, useComponentApiFunc } from "./model";
import { useEffectOnce } from "@/hooks/useEffectOnce";

interface IComponentApiUpdateState {
  state: unknown;
  instance: IComponentApi | undefined;
}

const ComponentApiContext = createContext<IComponentApi | undefined>(undefined);
const ComponentApiUpdateContext = createContext<IComponentApiUpdateState | undefined>({ state: {}, instance: undefined });

export const useComponentApiProvider: useComponentApiFunc = () => useContext(ComponentApiContext);

export const useComponentApiUpdate = (): IComponentApi | undefined => {
  return useContext(ComponentApiUpdateContext)?.instance;
};

interface IComponentApiProviderProps {
  id?: string;
  /** Externally created API instance to expose instead of creating a new one.
   * Its lifecycle (dispose) is owned by the creator, not by this provider. */
  instance?: IComponentApi | undefined;
}

const ComponentApiProvider: FC<PropsWithChildren<IComponentApiProviderProps>> = ({ id, instance: externalInstance, children }) => {
  const idLocal = useId();
  const parent = useComponentApiProvider();
  const [updateState, setUpdateState] = useState<IComponentApiUpdateState | undefined>(undefined);
  const [instance] = useState<IComponentApi>(() => externalInstance ?? new ComponentApiInstance(`${id}_${idLocal}`, parent, () => setUpdateState((prev) => ({ state: {}, instance: prev?.instance }))));
  useEffectOnce(() => () => {
    if (!externalInstance) instance.dispose();
  });
  if (updateState === undefined) setUpdateState({ state: {}, instance });

  return (
    <ComponentApiContext.Provider value={instance}>
      <ComponentApiUpdateContext.Provider value={updateState}>
        {children}
      </ComponentApiUpdateContext.Provider>
    </ComponentApiContext.Provider>
  );
};

export default ComponentApiProvider;
