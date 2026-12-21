import { IDataListBaseProps, InlineEditMode } from "@/components/dataList/models";
import { IConfigurableActionConfiguration } from "@/interfaces/configurableAction";
import { IConfigurableFormComponent, YesNoInherit } from "@/interfaces";
import { DataTableFullInstance } from "@/providers/dataTable/contexts";
import { ITableContextBaseProps } from "../dataTable/tableContext/models";

export interface IDataListComponentProps extends
  IDataListBaseProps,
  IDataListInlineEditableProps,
  Omit<ITableContextBaseProps, 'components'>,
  IConfigurableFormComponent {
}

export interface IDataListWithDataSourceProps extends IDataListComponentProps {
  dataSourceInstance: DataTableFullInstance;
}


interface IDataListInlineEditableProps {
  canDeleteInline?: YesNoInherit | undefined;
  customDeleteUrl?: string | undefined;
  canEditInline?: YesNoInherit | undefined;
  inlineEditMode?: InlineEditMode | undefined;
  customUpdateUrl?: string | undefined;
  canAddInline?: YesNoInherit | undefined;
  customCreateUrl?: string | undefined;
  onListItemSave?: string | undefined;
  onListItemSaveSuccessAction?: IConfigurableActionConfiguration | undefined;
  onRowDeleteSuccessAction?: IConfigurableActionConfiguration | undefined;
  modalWidth?: string | undefined;
  widthUnits?: string | undefined;
  customWidth?: number | undefined;
  showEditIcons?: boolean | undefined;
  noDataText?: string | undefined;
  noDataSecondaryText?: string | undefined;
  noDataIcon?: string | undefined;

  cardMinWidth?: string | undefined;
  cardMaxWidth?: string | undefined;
  cardHeight?: string | undefined;
  cardSpacing?: string | undefined;
  showBorder?: boolean | undefined;

  onListItemClick?: IConfigurableActionConfiguration | undefined;
  onListItemHover?: IConfigurableActionConfiguration | undefined;
  onListItemSelect?: IConfigurableActionConfiguration | undefined;
  onSelectionChange?: IConfigurableActionConfiguration | undefined;
}
