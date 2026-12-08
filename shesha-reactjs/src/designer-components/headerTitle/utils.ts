import { HEADER_TITLE_TYPE, IHeaderTitleComponentProps } from './models';

/** Name of the row in a card's or panel's header that holds the title and the extra area. */
export const HEADER_LAYOUT_NAME = 'headerLayout';

interface IHeaderTitleArgs {
  id: string;
  parentId: string;
  name: string;
  content: string | undefined;
}

export const createHeaderTitle = ({ id, parentId, name, content }: IHeaderTitleArgs): IHeaderTitleComponentProps => ({
  id,
  type: HEADER_TITLE_TYPE,
  propertyName: name,
  componentName: name,
  parentId,
  hidden: false,
  content,
});
