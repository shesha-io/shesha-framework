import { IConfigurableFormComponent, IRequiredParent } from '@/interfaces/formDesigner';
import { IFlatComponentsStructure, isConfigurableFormComponent, ROOT_COMPONENT_KEY } from '@/providers/form/models';
import { getComponentsChain } from '@/providers/form/utils';
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';

export type RequiredParentGetter = (type: string) => IRequiredParent | undefined;

/** The required parent (see `IToolboxComponent.requiredParent`) a component of `type` misses among `ancestorTypes`. */
export const getUnmetRequirement = (type: string, ancestorTypes: readonly string[], getRequiredParent: RequiredParentGetter): IRequiredParent | undefined => {
  const requirement = getRequiredParent(type);
  if (!isDefined(requirement)) return undefined;
  return ancestorTypes.some((ancestorType) => requirement.types.includes(ancestorType)) ? undefined : requirement;
};

/**
 * Types of the components a container sits in, the closest first: the component itself when the container is one
 * (a Container), then the components above it. Containers of their own (a tab, a column) point at their component in
 * `parents`, so they are followed too.
 */
export const getContainerAncestorTypes = (markup: IFlatComponentsStructure, containerId: string): string[] => {
  const types: string[] = [];
  const visited = new Set<string>();
  for (let id: string | undefined = containerId; isDefined(id) && id !== ROOT_COMPONENT_KEY && !visited.has(id); id = markup.parents[id]) {
    visited.add(id);
    const component = markup.allComponents[id];
    if (isConfigurableFormComponent(component)) types.push(component.type);
  }
  return types;
};

/**
 * The first required parent that a component, or a component inside it, would miss if the component were put into a
 * container whose `getContainerAncestorTypes` are `containerAncestorTypes`.
 */
export const getUnmetRequirementInside = (
  markup: IFlatComponentsStructure,
  componentId: string,
  containerAncestorTypes: readonly string[],
  getRequiredParent: RequiredParentGetter,
): IRequiredParent | undefined => {
  // on a form as it was loaded, a container of its own (a tab, a column) is linked to its component in `parents` only
  const ownedContainers = new Map<string, string[]>();
  Object.entries(markup.parents).forEach(([id, parentId]) => {
    if (!(markup.componentRelations[parentId] ?? []).includes(id))
      ownedContainers.set(parentId, [...(ownedContainers.get(parentId) ?? []), id]);
  });
  const visited = new Set<string>();
  const check = (id: string, ancestorTypes: readonly string[]): IRequiredParent | undefined => {
    if (visited.has(id)) return undefined;
    visited.add(id);
    const component = markup.allComponents[id];
    // containers of their own (a tab, a column) are in the markup too, but aren't components with a type
    if (!isConfigurableFormComponent(component) || isNullOrWhiteSpace(component.type))
      return checkChildren(id, ancestorTypes);
    return getUnmetRequirement(component.type, ancestorTypes, getRequiredParent) ?? checkChildren(id, [component.type, ...ancestorTypes]);
  };
  const checkChildren = (id: string, ancestorTypes: readonly string[]): IRequiredParent | undefined => {
    for (const childId of [...(markup.componentRelations[id] ?? []), ...(ownedContainers.get(id) ?? [])]) {
      const requirement = check(childId, ancestorTypes);
      if (isDefined(requirement)) return requirement;
    }
    return undefined;
  };
  return check(componentId, containerAncestorTypes);
};

/**
 * Whether the outermost component of a chain sits on the form. Deleting a component leaves the components inside it in
 * `allComponents`, but its own entry in `parents` goes, so their chain no longer leads to the root.
 */
const isOnForm = (markup: IFlatComponentsStructure, outermost: IConfigurableFormComponent): boolean => {
  const visited = new Set<string>();
  for (let id: string | undefined = markup.parents[outermost.id]; id !== ROOT_COMPONENT_KEY; id = markup.parents[id]) {
    if (id === undefined || visited.has(id)) return false;
    visited.add(id);
  }
  return true;
};

/**
 * The message of the required parent the component misses in `markup`, if it misses one. Components that aren't on the
 * form any more are left out.
 */
export const getRequiredParentViolation = (
  markup: IFlatComponentsStructure,
  componentId: string,
  getRequiredParent: RequiredParentGetter,
): string | undefined => {
  const component = markup.allComponents[componentId];
  if (!isConfigurableFormComponent(component) || getRequiredParent(component.type) === undefined) return undefined;

  let chain: IConfigurableFormComponent[];
  try {
    // the outermost component first, down to the component itself
    chain = getComponentsChain(markup, componentId);
  } catch {
    // a component inside itself, already reported by getComponentsChain
    return undefined;
  }
  const outermost = chain[0];
  if (!isDefined(outermost) || !isOnForm(markup, outermost)) return undefined;
  const ancestorTypes = chain.slice(0, -1).map((ancestor) => ancestor.type);
  return getUnmetRequirement(component.type, ancestorTypes, getRequiredParent)?.message;
};
