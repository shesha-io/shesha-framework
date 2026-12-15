import { IConfigurableFormComponent, IRequiredParent, IRequiredParentContainer, IToolboxComponent } from '@/interfaces/formDesigner';
import { IFlatComponentsStructure, isConfigurableFormComponent, isObjectWithStringId, ROOT_COMPONENT_KEY } from '@/providers/form/models';
import { getComponentsChain } from '@/providers/form/utils';
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';
import { unsafeGetValueByPropertyName } from '@/utils/object';

/** The parts of a component's definition the required parent checks need. */
export type RequiredParentDefinitionGetter = (type: string) => Pick<IToolboxComponent, 'requiredParent' | 'customContainerNames'> | undefined;

/** A component a container sits in, with the container of its own (see `customContainerNames`) when it's one. */
export interface IContainerAncestor {
  type: string;
  container?: string | undefined;
}

const meets = (ancestor: IContainerAncestor) => (required: string | IRequiredParentContainer): boolean =>
  typeof required === 'string'
    ? !isDefined(ancestor.container) && ancestor.type === required
    : ancestor.type === required.type && ancestor.container === required.container;

/** The required parent (see `IToolboxComponent.requiredParent`) a component of `type` misses among `ancestors`. */
export const getUnmetRequirement = (type: string, ancestors: readonly IContainerAncestor[], getDefinition: RequiredParentDefinitionGetter): IRequiredParent | undefined => {
  const requirement = getDefinition(type)?.requiredParent;
  if (!requirement) return undefined;
  return ancestors.some((ancestor) => requirement.types.some(meets(ancestor))) ? undefined : requirement;
};

const isContainerWithId = (value: unknown, id: string): boolean => isObjectWithStringId(value) && value.id === id;

/** The component owning a container of its own and the name it's registered under, or undefined for any other id. */
const getOwnContainer = (markup: IFlatComponentsStructure, containerId: string, getDefinition: RequiredParentDefinitionGetter): IContainerAncestor | undefined => {
  const ownerId = markup.parents[containerId];
  const owner = isDefined(ownerId) ? markup.allComponents[ownerId] : undefined;
  if (!isConfigurableFormComponent(owner)) return undefined;
  const container = (getDefinition(owner.type)?.customContainerNames ?? []).find((name) => {
    const value = unsafeGetValueByPropertyName(owner, name);
    return isContainerWithId(value, containerId) || (Array.isArray(value) && value.some((item) => isContainerWithId(item, containerId)));
  });
  return isDefined(container) ? { type: owner.type, container } : undefined;
};

/**
 * The components a container sits in, the closest first: the component itself when the container is one (a Container),
 * then the components above it. Containers of their own (a tab, a card's header) point at their component in `parents`,
 * so they are followed too, and listed with their name.
 */
export const getContainerAncestors = (markup: IFlatComponentsStructure, containerId: string, getDefinition: RequiredParentDefinitionGetter): IContainerAncestor[] => {
  const ancestors: IContainerAncestor[] = [];
  const visited = new Set<string>();
  for (let id: string | undefined = containerId; isDefined(id) && id !== ROOT_COMPONENT_KEY && !visited.has(id); id = markup.parents[id]) {
    visited.add(id);
    const component = markup.allComponents[id];
    const ancestor = isConfigurableFormComponent(component) ? { type: component.type } : getOwnContainer(markup, id, getDefinition);
    if (isDefined(ancestor)) ancestors.push(ancestor);
  }
  return ancestors;
};

/**
 * The first required parent that a component, or a component inside it, would miss if the component were put into a
 * container whose `getContainerAncestors` are `containerAncestors`.
 */
export const getUnmetRequirementInside = (
  markup: IFlatComponentsStructure,
  componentId: string,
  containerAncestors: readonly IContainerAncestor[],
  getDefinition: RequiredParentDefinitionGetter,
): IRequiredParent | undefined => {
  // on a form as it was loaded, a container of its own (a tab, a column) is linked to its component in `parents` only
  const ownedContainers = new Map<string, string[]>();
  Object.entries(markup.parents).forEach(([id, parentId]) => {
    if (!(markup.componentRelations[parentId] ?? []).includes(id))
      ownedContainers.set(parentId, [...(ownedContainers.get(parentId) ?? []), id]);
  });
  const visited = new Set<string>();
  const check = (id: string, ancestors: readonly IContainerAncestor[]): IRequiredParent | undefined => {
    if (visited.has(id)) return undefined;
    visited.add(id);
    const component = markup.allComponents[id];
    // containers of their own (a tab, a card's header) are in the markup too, but aren't components with a type
    if (!isConfigurableFormComponent(component) || isNullOrWhiteSpace(component.type)) {
      const ownContainer = getOwnContainer(markup, id, getDefinition);
      return checkChildren(id, isDefined(ownContainer) ? [ownContainer, ...ancestors] : ancestors);
    }
    return getUnmetRequirement(component.type, ancestors, getDefinition) ?? checkChildren(id, [{ type: component.type }, ...ancestors]);
  };
  const checkChildren = (id: string, ancestors: readonly IContainerAncestor[]): IRequiredParent | undefined => {
    for (const childId of [...(markup.componentRelations[id] ?? []), ...(ownedContainers.get(id) ?? [])]) {
      const requirement = check(childId, ancestors);
      if (isDefined(requirement)) return requirement;
    }
    return undefined;
  };
  return check(componentId, containerAncestors);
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
  getDefinition: RequiredParentDefinitionGetter,
): string | undefined => {
  const component = markup.allComponents[componentId];
  if (!isConfigurableFormComponent(component) || getDefinition(component.type)?.requiredParent === undefined) return undefined;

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
  const parentId = markup.parents[componentId];
  const ancestors = isDefined(parentId) ? getContainerAncestors(markup, parentId, getDefinition) : [];
  return getUnmetRequirement(component.type, ancestors, getDefinition)?.message;
};
