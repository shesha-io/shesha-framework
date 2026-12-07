import { IConfigurableFormComponent } from "@/providers/form/models";

/** Name of the component shown on its frame in the designer. */
export const getComponentDisplayName = (component: IConfigurableFormComponent): string =>
  component.componentName ?? component.propertyName ?? component.type;

/** Name shown on the frame of a container that belongs to `owner`, e.g. `tabs1 > Details` for a tab. */
export const getContainerName = (owner: IConfigurableFormComponent, part: string): string =>
  `${getComponentDisplayName(owner)} > ${part}`;
