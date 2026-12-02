import { IConfigurableFormComponent, IRequiredParent } from '@/interfaces/formDesigner';
import { IFlatComponentsStructure, isConfigurableFormComponent, ROOT_COMPONENT_KEY } from '@/providers/form/models';
import { getComponentsChain } from '@/providers/form/utils';
import { isDefined } from '@/utils/nullables';

export type RequiredParentGetter = (type: string) => IRequiredParent | undefined;

/** The required parent (see `IToolboxComponent.requiredParent`) a component of `type` misses among `ancestorTypes`. */
export const getUnmetRequirement = (type: string, ancestorTypes: readonly string[], getRequiredParent: RequiredParentGetter): IRequiredParent | undefined => {
  const requirement = getRequiredParent(type);
  if (!requirement) return undefined;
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
  if (!outermost || !isOnForm(markup, outermost)) return undefined;
  const ancestorTypes = chain.slice(0, -1).map((ancestor) => ancestor.type);
  return getUnmetRequirement(component.type, ancestorTypes, getRequiredParent)?.message;
};
