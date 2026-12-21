import { IToolboxComponent } from '@/interfaces';
import { CodeOutlined } from '@ant-design/icons';
import { MetadataProvider, useConfigurableAction } from '@/providers';
import { getFullSizeWrapperDesignerStyle } from '@/components/formDesigner/utils/stylingUtils';
import { useDataset } from '@/providers/datasetManager/hooks';
import { getSettings } from './settingsForm';
import { DatasetConnector } from './datasetConnector';
import { IDatasetConnectorComponentProps, IDatasetConnectorRegisterActionsPayload } from './model';
import ComponentsContainer from '@/components/formDesigner/containers/componentsContainer';
import ContainerComponent from '@/designer-components/container/containerComponent';
import { useCallback, useRef } from 'react';
import { useChildComponents } from '@/providers/form/providers/formMarkupProvider';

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
    return <MetadataProvider modelType={store?.modelType} id={model.id}>{children}</MetadataProvider>;
  },
  Factory: ({ model, form }) => {
    const { id, componentName } = model;
    const owner = componentName ?? 'DatasetConnector';
    const components = useChildComponents(id);
    const actions = useRef<IDatasetConnectorRegisterActionsPayload | undefined>(undefined);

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
      : <DatasetConnector {...model} registerActions={registerActions} components={components} />;
  },
  settingsFormMarkup: getSettings,
};

export default DatasetConnectorComponent;
