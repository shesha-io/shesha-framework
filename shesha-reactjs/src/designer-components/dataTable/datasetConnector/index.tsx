import { DataTypes, IObjectMetadata, IPropertyMetadata, IToolboxComponent } from '@/interfaces';
import { CodeOutlined } from '@ant-design/icons';
import { MetadataProvider, useConfigurableAction, useMetadataDispatcher } from '@/providers';
import { getFullSizeWrapperDesignerStyle } from '@/components/formDesigner/utils/stylingUtils';
import { useDataset } from '@/providers/datasetManager/hooks';
import { getSettings } from './settingsForm';
import { DatasetConnector } from './datasetConnector';
import { IDatasetConnectorComponentProps, IDatasetConnectorRegisterActionsPayload } from './model';
import ComponentsContainer from '@/components/formDesigner/containers/componentsContainer';
import ContainerComponent from '@/designer-components/container/containerComponent';
import { useCallback, useEffect, useRef, useState } from 'react';
import { isDefined, isNullOrWhiteSpace } from '@/utils';
import { isCalculatedColumn, ITableCalculatedColumn } from '@/providers/dataTable/interfaces';
import { DataTableFullInstance } from '@/providers/dataTable/contexts';
import { IMetadataDispatcher } from '@/providers/metadataDispatcher/contexts';
import { isEntityTypeIdEmpty } from '@/providers/metadataDispatcher/entities/utils';

const registerCalcModel = (
  store: DataTableFullInstance<object>,
  metadataDispatcher: IMetadataDispatcher,
  setModelType: (modelType: string) => void,
): void => {
  const newModelType = `${store.modelType}_calculated`;
  const calculatedColumns = store.columns.filter((x) => isCalculatedColumn(x) && !isNullOrWhiteSpace(x.propertyName));

  if (!isEntityTypeIdEmpty(store.modelType) && calculatedColumns.length > 0) {
    void metadataDispatcher.getMetadata({ modelType: store.modelType, dataType: DataTypes.entityReference })
      .then((metadata) => {
        const calculatedProps: IPropertyMetadata[] = calculatedColumns.map((p: ITableCalculatedColumn) => ({
          path: p.propertyName ?? '',
          dataType: DataTypes.string,
          label: p.caption,
        }));
        if (isDefined(metadata?.properties)) {
          if (Array.isArray(metadata.properties)) {
            const md = { ...metadata, properties: [...metadata.properties, ...calculatedProps] };
            metadataDispatcher.registerModel(newModelType, Promise.resolve(md));
            setModelType(newModelType);
          } else {
            void metadata.properties().then((props) => {
              const md = { ...metadata, properties: [...props, ...calculatedProps] };
              metadataDispatcher.registerModel(newModelType, Promise.resolve(md));
              setModelType(newModelType);
            });
          }
        }
      });
  }

  if (isEntityTypeIdEmpty(store.modelType) && store.columns.length > 0) {
    const newProps: IPropertyMetadata[] = store.columns.filter((x) => x.columnType === 'calculated' || x.columnType === 'data')
      .map((p: ITableCalculatedColumn) => ({
        path: p.propertyName ?? '',
        dataType: DataTypes.string,
        label: p.caption,
      }));
    const md: IObjectMetadata = { properties: [...newProps], dataType: DataTypes.object };
    metadataDispatcher.registerModel(newModelType, Promise.resolve(md));
    setModelType(newModelType);
  }
};

const DatasetConnectorComponent: IToolboxComponent<IDatasetConnectorComponentProps> = {
  type: 'datasetConnector',
  isInput: false,
  isOutput: false,
  // isHidden: true,
  name: 'Data connector',
  icon: <CodeOutlined />,
  getWrapperStyle: (model) => getFullSizeWrapperDesignerStyle(model),
  useSettingsWrapper: ({ model, children }) => {
    const store = useDataset(model.datasetId);
    const metadataDispatcher = useMetadataDispatcher();
    const [modelType, setModelType] = useState(store?.modelType);

    useEffect(() => {
      if (isDefined(store)) registerCalcModel(store, metadataDispatcher, setModelType);
    }, [metadataDispatcher, store, store?.modelType]);

    return <MetadataProvider modelType={modelType} id={model.id}>{children}</MetadataProvider>;
  },
  Factory: ({ model, form }) => {
    const { id, componentName } = model;
    const owner = componentName ?? 'DatasetConnector';
    const actions = useRef<IDatasetConnectorRegisterActionsPayload | undefined>(undefined);

    const store = useDataset(model.datasetId);
    const metadataDispatcher = useMetadataDispatcher();
    const [modelType, setModelType] = useState(store?.modelType);

    useEffect(() => {
      if (form.formMode !== 'designer' && isDefined(store))
        registerCalcModel(store, metadataDispatcher, setModelType);
    }, [metadataDispatcher, store?.modelType, form.formMode, store]);

    useConfigurableAction({ name: "Start create", owner: owner, ownerUid: id, hasArguments: false,
      executer: () => actions.current?.create() ?? Promise.reject(),
    });
    useConfigurableAction({ name: "Start edit", owner: owner, ownerUid: id, hasArguments: false,
      executer: () => actions.current?.edit() ?? Promise.reject(),
    });
    useConfigurableAction({ name: "Cancel edit", owner: owner, ownerUid: id, hasArguments: false,
      executer: () => actions.current?.cancel() ?? Promise.reject(),
    });
    useConfigurableAction({ name: "Save", owner: owner, ownerUid: id, hasArguments: false,
      executer: () => actions.current?.save() ?? Promise.reject(),
    });
    useConfigurableAction({ name: "Reset values", owner: owner, ownerUid: id, hasArguments: false,
      executer: () => actions.current?.reset() ?? Promise.reject(),
    });
    useConfigurableAction({ name: "Delete item", owner: owner, ownerUid: id, hasArguments: false,
      executer: () => actions.current?.delete() ?? Promise.reject(),
    });

    const registerActions = useCallback((c: IDatasetConnectorRegisterActionsPayload) => actions.current = c, [actions]);

    return form.formMode === 'designer'
      ? <ComponentsContainer containerId={model.id} dynamicComponents={model.isDynamic === true ? model.components : ContainerComponent.emptyComponents} />
      : (
        <MetadataProvider modelType={modelType} id={model.id}>
          <DatasetConnector {...model} registerActions={registerActions} />
        </MetadataProvider>
      );
  },
  settingsFormMarkup: getSettings,
};

export default DatasetConnectorComponent;
