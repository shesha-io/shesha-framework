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
import { useCallback, useRef, useState } from 'react';
import { isNullOrWhiteSpace } from '@/utils';
import { isCalculatedColumn, isDataColumn, ITableDataColumn } from '@/providers/dataTable/interfaces';
import { DataTableFullInstance } from '@/providers/dataTable/contexts';
import { getEntityTypeIdentifier, isEntityTypeIdEmpty } from '@/providers/metadataDispatcher/entities/utils';

import { useDeepCompareEffect } from '@/hooks/useDeepCompareEffect';

const useConnectorModelType = (store: DataTableFullInstance | undefined, enabled = true): DataTableFullInstance['modelType'] => {
  const metadataDispatcher = useMetadataDispatcher();
  const entityType = store?.modelType;
  const hasEntityType = !isEntityTypeIdEmpty(entityType);
  const properties: IPropertyMetadata[] = (store?.columns ?? [])
    .filter((column): column is ITableDataColumn => hasEntityType
      ? isCalculatedColumn(column) && !isNullOrWhiteSpace(column.propertyName)
      : isCalculatedColumn(column) || isDataColumn(column))
    .map((column) => ({
      path: column.propertyName ?? '',
      dataType: DataTypes.string,
      label: column.caption,
    }));
  const entity = hasEntityType ? getEntityTypeIdentifier(entityType) : undefined;
  const schemaKey = enabled && properties.length > 0
    ? `calculated:${JSON.stringify([entity?.module, entity?.name, properties])}`
    : undefined;
  const [registeredKey, setRegisteredKey] = useState<string>();

  useDeepCompareEffect(() => {
    if (schemaKey === undefined) return;

    let cancelled = false;
    const register = async (): Promise<void> => {
      const metadata = hasEntityType
        ? await metadataDispatcher.getMetadata({ modelType: entityType, dataType: DataTypes.entityReference })
        : undefined;
      if (hasEntityType && !metadata?.properties) return;

      const baseProperties = typeof metadata?.properties === 'function' ? await metadata.properties() : metadata?.properties ?? [];
      if (cancelled) return;

      const model: IObjectMetadata = {
        dataType: DataTypes.object,
        ...metadata,
        properties: [...baseProperties, ...properties],
      };
      metadataDispatcher.registerModel(schemaKey, Promise.resolve(model));
      setRegisteredKey(schemaKey);
    };

    void register().catch((error) => {
      if (!cancelled) console.error('Failed to load dataset connector metadata', error);
    });
    return () => {
      cancelled = true;
    };
  }, [metadataDispatcher, entityType, schemaKey, properties, hasEntityType]);

  return registeredKey === schemaKey ? registeredKey ?? entityType : entityType;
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
    const modelType = useConnectorModelType(useDataset(model.datasetId));

    return <MetadataProvider modelType={modelType} id={model.id}>{children}</MetadataProvider>;
  },
  Factory: ({ model, form }) => {
    const { id, componentName } = model;
    const owner = componentName ?? 'DatasetConnector';
    const actions = useRef<IDatasetConnectorRegisterActionsPayload | undefined>(undefined);

    const modelType = useConnectorModelType(useDataset(model.datasetId), form.formMode !== 'designer');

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
