import { IConfigurableFormComponent } from '@/providers/form/models';
import { ComponentDefinition, IStoredFilter } from '@/interfaces';

export interface ITableViewSelectorComponentProps extends IConfigurableFormComponent {
  datasetId?: string | undefined;
  filters: IStoredFilter[];
  persistSelectedFilters?: boolean | undefined;
  showIcon?: boolean | undefined;
}

export type TableViewSelectorComponentDefinition = ComponentDefinition<"tableViewSelector", ITableViewSelectorComponentProps>;
