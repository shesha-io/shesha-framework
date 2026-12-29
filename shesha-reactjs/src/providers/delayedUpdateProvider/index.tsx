import { FC, PropsWithChildren, useCallback, useContext, useMemo, useRef } from 'react';
import {
  DelayedUpdateProviderActionsContext,
  IDelayedUpdateStateContext,
  IDelayedUpdateActionContext,
} from './context';
import { IDelayedUpdateGroup } from './models';
import { IAnyObject } from '@/interfaces';

const getOrCreateGroup = (groups: IDelayedUpdateGroup[], groupName: string): IDelayedUpdateGroup => {
  const existing = groups.find((x) => x.name === groupName);
  if (existing)
    return existing;

  const newGroup = { name: groupName, items: [] };
  groups.push(newGroup);
  return newGroup;
};

const DelayedUpdateProvider: FC<PropsWithChildren> = ({ children }) => {
  const state = useRef<IDelayedUpdateStateContext>({ groups: [] });
  const allGroups = state.current.groups;

  const addItem = useCallback((groupName: string, id: string, data: IAnyObject): void => {
    const group = getOrCreateGroup(allGroups, groupName);
    const item = group.items.find((x) => x.id === id);
    if (item)
      item.data = data;
    else
      group.items.push({ id, data });
  }, [allGroups]);

  const removeItem = useCallback((groupName: string, id: string): void => {
    const group = allGroups.find((x) => x.name === groupName);
    if (group)
      group.items = group.items.filter((x) => x.id !== id);
  }, [allGroups]);

  const getPayload = useCallback((): IDelayedUpdateGroup[] | undefined => {
    const obj = [...allGroups.filter((g) => g.items.length > 0)];
    return obj.length > 0 ? obj : undefined;
  }, [allGroups]);

  const value = useMemo(() => ({ addItem, removeItem, getPayload }), [addItem, removeItem, getPayload]);

  return <DelayedUpdateProviderActionsContext.Provider value={value}>{children}</DelayedUpdateProviderActionsContext.Provider>;
};

const useDelayedUpdateOrUndefined = (): IDelayedUpdateActionContext | undefined => useContext(DelayedUpdateProviderActionsContext);

export const addDelayedUpdateProperty = <TData extends object = object>(data: TData, delayedUpdate: IDelayedUpdateGroup[]): void => {
  (data as Record<string, unknown>)["_delayedUpdate"] = delayedUpdate;
};

export { DelayedUpdateProvider, useDelayedUpdateOrUndefined };
