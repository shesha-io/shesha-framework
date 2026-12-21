import { IButtonStyleValue } from '@/designer-components/button/interfaces';
import { IButtonItem, IConfigurableFormComponent } from '@/providers';

interface IAdvancedFilterButton extends IConfigurableFormComponent<IButtonStyleValue> {
  datasetId?: string | undefined;
}

export interface IAdvancedFilterButtonComponentProps extends Omit<IButtonItem, "readOnly" | "editMode" | "hidden">, IAdvancedFilterButton, Omit<IButtonStyleValue, 'style'> { }
