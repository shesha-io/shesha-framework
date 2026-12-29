import { FC, PropsWithChildren, useContext, useMemo } from 'react';
import { IComponentRelations, IComponentsDictionary, IConfigurableFormComponent, IFlatComponentsStructure, isConfigurableFormComponent } from '../models';
import { createNamedContext } from '@/utils/react';
import { throwError } from '@/utils/errors';
import { isNullOrWhiteSpace } from '@/utils/nullables';

export interface IFormFlatMarkupProviderProps {
  markup: IFlatComponentsStructure;
}

const FormFlatMarkupContext = createNamedContext<IFlatComponentsStructure | undefined>(undefined, "FormFlatMarkupContext");

export const FormFlatMarkupProvider: FC<PropsWithChildren<IFormFlatMarkupProviderProps>> = ({ children, markup }) => {
  return (
    <FormFlatMarkupContext.Provider value={markup}>
      {children}
    </FormFlatMarkupContext.Provider>
  );
};

export const useFormMarkup = (): IFlatComponentsStructure => useContext(FormFlatMarkupContext) ?? throwError("useFormMarkup must be used within a FormFlatMarkupProvider");

/** Returns component model by component id  */
export const useComponentModel = (id: string): IConfigurableFormComponent => {
  const markup = useFormMarkup();
  const component = markup.allComponents[id];
  if (!isConfigurableFormComponent(component))
    throw new Error(`Component with id ${id} is not found`);

  return component;
};

export const useChildComponents = (containerId: string): IConfigurableFormComponent[] => {
  const markup = useFormMarkup();

  const result = useMemo(() => {
    const { componentRelations, allComponents } = markup;
    const childIds = componentRelations[containerId];
    if (!childIds)
      return [];
    const components: IConfigurableFormComponent[] = [];
    childIds.forEach((childId) => {
      const component = allComponents[childId];
      if (isConfigurableFormComponent(component))
        components.push(component);
    });
    return components;
  }, [markup, containerId]);

  return result;
};

/**
 * Returns a self-contained flat markup of the container and all its descendants
 * (direct and nested). The container itself is included so that
 * `componentRelations[containerId]` lists its direct children.
 */
export const useChildComponentsFull = (containerId: string): IFlatComponentsStructure => {
  const markup = useFormMarkup();

  const result = useMemo(() => {
    const { componentRelations, allComponents, parents } = markup;

    // Raw containers (e.g. tab panes) are linked to their parent only via `parents`
    // and are missing from the parent's `componentRelations` - index those edges
    // so descendants inside custom containers are collected as well.
    const rawChildren = new Map<string, string[]>();
    Object.entries(parents).forEach(([childId, parentId]) => {
      if (isNullOrWhiteSpace(parentId) || componentRelations[parentId]?.includes(childId) === true)
        return;
      const list = rawChildren.get(parentId);
      if (list)
        list.push(childId);
      else
        rawChildren.set(parentId, [childId]);
    });

    const childrenOf = (id: string): string[] => [
      ...(componentRelations[id] ?? []),
      ...(rawChildren.get(id) ?? []),
    ];

    const descendantIds = new Set<string>([containerId]);
    const queue = childrenOf(containerId);

    while (queue.length > 0) {
      const childId = queue.shift()!;
      if (descendantIds.has(childId))
        continue;
      descendantIds.add(childId);
      queue.push(...childrenOf(childId));
    }

    const childAllComponents: IComponentsDictionary = {};
    const childComponentRelations: IComponentRelations = {};
    const childParents: Record<string, string> = {};

    descendantIds.forEach((id) => {
      const component = allComponents[id];
      if (component !== undefined)
        childAllComponents[id] = component;

      const nestedIds = componentRelations[id]?.filter((nestedId) => descendantIds.has(nestedId));
      if (nestedIds !== undefined && nestedIds.length > 0)
        childComponentRelations[id] = nestedIds;

      const parentId = parents[id];
      if (parentId !== undefined)
        childParents[id] = parentId;
    });

    return { allComponents: childAllComponents, componentRelations: childComponentRelations, parents: childParents };
  }, [markup, containerId]);

  return result;
};

export const useChildComponentIds = (containerId: string): string[] => {
  const { componentRelations } = useFormMarkup();
  const childIds = componentRelations[containerId];
  return childIds ?? [];
};
