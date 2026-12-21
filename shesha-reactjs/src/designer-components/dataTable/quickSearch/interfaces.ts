import { IConfigurableFormComponent } from '@/providers/form/models';
import { ComponentDefinition } from '@/interfaces';

export interface IQuickSearchComponentProps extends IConfigurableFormComponent {
  datasetId?: string | undefined;
};

export type QuickSearchComponentDefinition = ComponentDefinition<"datatable.quickSearch", IQuickSearchComponentProps>;
