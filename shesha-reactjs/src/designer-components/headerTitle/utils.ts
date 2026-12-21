import { ValueOrCodeEvaluator } from '@/providers/form/models';
import { isPropertySettings } from '@/designer-components/_settings/utils/utils';
import { HEADER_TITLE_TYPE, IHeaderTitleComponentProps } from './models';

export const HEADER_LAYOUT_NAME = 'headerLayout';

type HeaderTitleContent = ValueOrCodeEvaluator<string> | undefined;

// A JS-configured label is moved as is, so the title still evaluates it.
export const getHeaderTitleContent = (label: unknown): ValueOrCodeEvaluator<string> =>
  typeof label === 'string' || isPropertySettings<string>(label) ? label : '';

interface IHeaderTitleArgs {
  id: string;
  parentId: string;
  name: string;
  content: HeaderTitleContent;
}

export const createHeaderTitle = ({ id, parentId, name, content }: IHeaderTitleArgs): Omit<IHeaderTitleComponentProps, 'content'> & { content: HeaderTitleContent } => ({
  id,
  type: HEADER_TITLE_TYPE,
  propertyName: name,
  componentName: name,
  parentId,
  hidden: false,
  content,
});
