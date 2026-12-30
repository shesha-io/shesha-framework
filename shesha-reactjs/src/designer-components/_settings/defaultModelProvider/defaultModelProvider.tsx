import {
  createContext,
  PropsWithChildren,
  ReactElement,
  useContext,
  useEffect,
  useState,
} from 'react';
import { DefaultModelInstance, IDefaultModelInstance } from './defaultModelInstance';

import { isDefined } from '@/utils/nullables';

interface IDefaultModelProviderProps<TData extends object = object> {
  name: string;
  defaultModel?: TData | undefined;
  model?: TData | undefined;
  updateModelIfChanged?: boolean | undefined;
}

const DefaultModelProviderStateContext = createContext<IDefaultModelInstance<object> | undefined>(undefined);

export const useDefaultModelActionsOrUndefined = <TModel extends object = object>(): IDefaultModelInstance<TModel> | undefined => useContext(DefaultModelProviderStateContext) as IDefaultModelInstance<TModel> | undefined;

export const useDefaultModelPropertyUpdateSubscription = (propertyName: string): object => {
  const defaultModel = useDefaultModelActionsOrUndefined();
  const [dummy, updateProperty] = useState({});
  useEffect(() => {
    if (!isDefined(defaultModel)) return undefined;
    // Subscribe to changes
    const unsubscribe = defaultModel.subscribePropertyUpdate(propertyName, () => updateProperty({}));
    return unsubscribe; // Cleanup on unmount
  }, [defaultModel, propertyName]);

  return dummy;
};

const DefaultModelProvider = <TData extends object = object>(props: PropsWithChildren<IDefaultModelProviderProps<TData>>): ReactElement => {
  const [, forceUpdate] = useState({});
  const [instance] = useState<IDefaultModelInstance<object>>(() => new DefaultModelInstance<object>(() => forceUpdate({})));

  // Update models if props changed
  useEffect(() => {
    if (props.model !== undefined && props.updateModelIfChanged === true) instance.setModel(props.model);
  }, [instance, props.model, props.updateModelIfChanged]);
  useEffect(() => {
    if (props.defaultModel !== undefined) instance.setDefaultModel(props.name, props.defaultModel);
  }, [instance, props.defaultModel, props.name]);

  return (
    <DefaultModelProviderStateContext.Provider value={instance}>
      {props.children}
    </DefaultModelProviderStateContext.Provider>
  );
};

export default DefaultModelProvider;
