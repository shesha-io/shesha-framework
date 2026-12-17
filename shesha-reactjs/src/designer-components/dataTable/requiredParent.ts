import { IRequiredParent } from "@/interfaces/formDesigner";

/** Types of the Data Context components: the current one and the legacy one. */
const DATA_CONTEXT_TYPES = ['dataContext', 'datatableContext'];

/** Required parent of a component that reads its data from the closest Data Context. */
export const dataContextRequired = (componentName: string): IRequiredParent => ({
  types: DATA_CONTEXT_TYPES,
  message: `${componentName} must be placed inside a Data Context.`,
});
