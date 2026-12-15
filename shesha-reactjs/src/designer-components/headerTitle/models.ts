import { IConfigurableFormComponent } from '@/providers/form/models';

export const HEADER_TITLE_TYPE = 'headerTitle';

export interface IHeaderTitleComponentProps extends IConfigurableFormComponent {
  content?: string | undefined;
}
