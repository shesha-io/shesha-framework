import ComponentsContainer from "@/components/formDesigner/containers/componentsContainer";
import { FormRawMarkup, IFormSettings } from "@/interfaces";
import { FormItemProvider } from "@/providers";
import { DataListCrudProvider, DataProcessor } from "@/providers/dataListCrudContext/index";
import { CrudMode } from "@/providers/crudContext/models";
import { ComponentsContainerProvider } from "@/providers/form/nesting/containerContext";
import { FormMarkupConverter } from "@/providers/formMarkupConverter/index";
import { Component, ErrorInfo, ReactNode } from "react";
import CrudActionButtons from "./crudActionButtons";
import { ItemContainerForm } from "./itemContainerForm";
import { useStyles } from './styles/styles';
import { ConfigurationLoadingError } from '@/providers/configurationItemsLoader/errors';
import { useResolvedFormLayout } from '@/providers/form/useResolvedFormLayout';

import { isNotNullOrWhiteSpace } from '@/utils/nullables';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class DataListItemErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // Log error for debugging
    if (error instanceof ConfigurationLoadingError) {
      console.error('Configuration loading error in DataList item:', error.message);
    } else {
      console.error('Error rendering DataList item:', error, errorInfo);
    }
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      // Return fallback or null to show placeholder
      return Boolean(this.props.fallback) ? this.props.fallback : null;
    }

    return this.props.children;
  }
}

export interface IDataListItemProps<TValue extends object = object> {
  listId: string;
  listName?: string | undefined;
  itemIndex: number;
  itemId?: string;

  allowEdit: boolean;
  updater?: DataProcessor<TValue> | undefined;
  allowDelete: boolean;
  deleter?: (() => Promise<void>) | undefined;
  editMode: CrudMode;
  data?: TValue;
  markup: FormRawMarkup;
  formSettings: IFormSettings;
  allowChangeEditMode: boolean;
  autoSave?: boolean;

  isNewObject: boolean;
}

export const DataListItemRenderer = <TValue extends object = object>(props: IDataListItemProps<TValue>): ReactNode => {
  const {
    listId,
    itemIndex,
    itemId,
    data,

    allowEdit,
    updater,
    allowDelete,
    deleter,
    editMode,
    markup,
    formSettings,
    allowChangeEditMode,
    autoSave,
    isNewObject,
  } = props;
  const { styles } = useStyles();
  const formLayout = useResolvedFormLayout(formSettings);
  const itemListId = `${listId}_${!!isNotNullOrWhiteSpace(itemId) ? itemId.toString() : itemIndex}`;

  return (
    <DataListItemErrorBoundary>
      <div key={itemListId} style={{ width: '100%' }}>

        <FormMarkupConverter markup={markup} formSettings={formSettings}>
          {(flatComponents) => {
            return (
              <DataListCrudProvider
                isNewObject={isNewObject}
                data={data}
                allowEdit={allowEdit}
                updater={updater}
                allowDelete={allowDelete}
                deleter={deleter}
                mode={editMode}
                allowChangeMode={allowChangeEditMode}
                autoSave={autoSave}
                formFlatMarkup={flatComponents}
                formSettings={formSettings}
              >
                <div className={styles.shaDatalistCell}>

                  <ComponentsContainerProvider ContainerComponent={ItemContainerForm}>
                    {/* add FormItemProvider to reset namePrefix and other SubForm settings if DataList uses inside SubForm*/}
                    <FormItemProvider namePrefix="" labelCol={formLayout.labelCol} wrapperCol={formLayout.wrapperCol}>
                      <ComponentsContainer containerId="root" />
                    </FormItemProvider>
                  </ComponentsContainerProvider>
                  <div className={styles.shaDatalistActions}>
                    <CrudActionButtons />
                  </div>
                </div>
              </DataListCrudProvider>
            );
          }}
        </FormMarkupConverter>
      </div>
    </DataListItemErrorBoundary>
  );
};
