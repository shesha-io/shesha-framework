import FileSaver from 'file-saver';
import { useMemo, useState, FC, Key } from 'react';
import {
  App,
  Button,
  Card,
  Empty,
  Form,
  Result,
  Skeleton,
  Spin,
  Switch,
  Tree,
  TreeProps,
} from 'antd';
import { getFileNameFromResponse } from '@/utils/fetchers';
import { useHttpClient } from '@/providers';
import { EMPTY_FILTER, FilterState } from './models';
import { ExportFilter } from './filter';
import { useTreeForExport } from '@/configuration-studio/apis';
import { isConfigItemTreeNode, isNodeWithChildren, TreeNode } from '@/configuration-studio/models';
import { DownOutlined } from '@ant-design/icons';
import { getTitleWithHighlight } from '@/configuration-studio/filter-utils';
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';

export interface IExportInterface {
  exportExecuter: () => Promise<void>;
  canExport: () => boolean;
  exportInProgress: boolean;
}

interface IConfigurationItemsExportProps {
  onExported?: () => void;
  setExporterApi: (ref: IExportInterface) => void;
}

const ConfigurationItemsExport: FC<IConfigurationItemsExportProps> = (props) => {
  const [filterState, setFilterState] = useState<FilterState>(EMPTY_FILTER);
  const [exportDependencies, setExportDependencies] = useState<boolean>(true);
  const httpClient = useHttpClient();
  const { message } = App.useApp();

  const [checkedIds, setCheckedIds] = useState<Key[]>([]);
  const [exportInProgress, setExportInProgress] = useState(false);
  const { data: treeData, error, isLoading, mutate: refreshTree } = useTreeForExport();

  const treeNodes = treeData?.treeNodes;
  const filteredTreeNodes = useMemo<TreeNode[] | undefined>(() => {
    if (!isDefined(treeNodes))
      return undefined;

    const { quickSearch, mode } = filterState;

    const loop = (data: TreeNode[]): TreeNode[] => {
      const result: TreeNode[] = [];
      data.forEach((node) => {
        if (isConfigItemTreeNode(node)) {
          const filterPassed = mode === 'all' ||
            (mode === 'updated' && node.flags.isUpdated) ||
            (mode === 'updated-by-me' && node.flags.isUpdatedByMe);
          if (filterPassed) {
            // In "updated" / "updated-by-me" mode every visible node is already flagged,
            // so the orange dot adds no information suppress it for display only.
            const displayNode = mode !== 'all' ? { ...node, flags: { ...node.flags, isUpdated: false } } : node;
            if (!isNullOrWhiteSpace(quickSearch)) {
              const newTitle = getTitleWithHighlight(displayNode, quickSearch);
              if (isDefined(newTitle))
                result.push({ ...displayNode, title: newTitle });
            } else
              result.push(displayNode);
          }
        }

        if (isNodeWithChildren(node)) {
          const nodeChildren = loop(node.children);
          if (nodeChildren.length > 0)
            result.push({ ...node, children: nodeChildren });
        }
      });
      return result;
    };

    const newNodes = loop(treeNodes);
    return newNodes;
  }, [treeNodes, filterState]);

  const getExportFilter = (): object => {
    return { in: [{ var: 'id' }, checkedIds] };
  };

  const exportExecuter = (): Promise<void> => {
    const filter = getExportFilter();
    const exportUrl = `/api/services/app/ConfigurationStudio/ExportPackage`;

    setExportInProgress(true);
    return httpClient.post<BlobPart>(exportUrl, {
      filter: JSON.stringify(filter),
      exportDependencies: exportDependencies,
    }, { responseType: 'blob' })
      .then((response) => {
        const fileName = getFileNameFromResponse(response) ?? 'package.zip';
        FileSaver(new Blob([response.data]), fileName, { autoBom: false });
        setExportInProgress(false);
        if (isDefined(props.onExported))
          props.onExported();
      })
      .catch((e) => {
        throw e;
      })
      .finally(() => setExportInProgress(false));
  };

  props.setExporterApi({
    exportExecuter: exportExecuter,
    canExport: () => {
      if (checkedIds.length === 0) {
        message.info("Please select items to export");
        return false;
      }

      return true;
    },
    exportInProgress: exportInProgress,
  });

  const onRefreshClick = (): void => {
    void refreshTree();
  };

  const onCheck: TreeProps["onCheck"] = (checkedIds): void => {
    if (Array.isArray(checkedIds))
      setCheckedIds(checkedIds);
  };

  return (
    <Spin spinning={exportInProgress} description="Exporting...">
      <Form>
        <Form.Item label="Filter by">
          <ExportFilter value={filterState} onChange={setFilterState} />
        </Form.Item>
        {isDefined(error) ? ((
          <Result
            status="500"
            title="500"
            subTitle="Sorry, something went wrong."
            extra={<Button type="primary" onClick={onRefreshClick}>Refresh</Button>}
          />
        )) : error}
        <Skeleton loading={isLoading}>
          {isDefined(filteredTreeNodes) ? ((
            filteredTreeNodes.length > 0
              ? (
                <>
                  <Card
                    styles={{ body: { padding: 0, maxHeight: '70vh', overflowY: 'auto' } }}
                  >
                    <Tree<TreeNode>
                      showLine
                      checkable
                      showIcon
                      switcherIcon={<DownOutlined />}
                      treeData={filteredTreeNodes}
                      onCheck={onCheck}
                      checkedKeys={checkedIds}
                    />
                  </Card>
                  <Form.Item label="Include dependencies">
                    <Switch checked={exportDependencies} onChange={setExportDependencies}></Switch>
                  </Form.Item>
                </>
              )
              : (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No items found" />
              )
          )) : filteredTreeNodes}
        </Skeleton>
      </Form>
    </Spin>
  );
};

export default ConfigurationItemsExport;
