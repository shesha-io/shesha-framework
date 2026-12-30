import GrouppedObjectsTree from '@/components/grouppedObjectsTree';
import { FC, useEffect, useState } from 'react';
import { ApiOutlined } from '@ant-design/icons';
import { Tooltip } from 'antd';
import { PermissionedObjectDto } from '@/apis/permissionedObject';
import { IConfigurableActionConfiguration, useConfigurableActionDispatcher, useConfigurableActionImplementation, useHttpClient } from '@/providers';
import { useLocalStorage } from '@/hooks';
import { InterfaceOutlined } from '@/icons/interfaceOutlined';
import { ISetGroupingArguments } from './set-grouping-arguments';
import { IUpdateItemArguments } from './update-item-arguments';
import { ISetSearchTextArguments } from './set-search-text-arguments';
import { extractAjaxResponse, IAjaxResponse } from '@/interfaces/ajaxResponse';
import { useAvailableConstantsData } from '@/providers/form/utils';
import { ShaSpin } from '../shaSpin';
import { isDefined, isNotEmpty, isNotNullOrWhiteSpace, undefinedIfEmpty } from '@/utils/nullables';
import { buildUrl } from '@/utils';
import { SetGroupingAction, SetSearchTextAction, UpdateItemAction } from './configurableActions';
import { firstNonEmptyString } from '@/utils/string';

interface IPermissionedObjectsTreeProps {
  objectsType?: string | undefined;
  height?: string | undefined;

  defaultAccess?: number | undefined;

  /**
   * A callback for when the value of this component changes
   */
  onChange?: ((newValue: string | undefined) => void) | undefined;

  formComponentName?: string | undefined;

  formComponentId?: string | undefined;

  onSelectAction?: IConfigurableActionConfiguration | undefined;

  searchText?: string | undefined;
}

const PermissionedObjectsTree: FC<IPermissionedObjectsTreeProps> = (props) => {
  const [openedKeys, setOpenedKeys] = useLocalStorage('shaPermissionedObjects.toolbox.objects.openedKeys.' + props.objectsType, ['']);
  const [searchText, setSearchText] = useLocalStorage('shaPermissionedObjects.toolbox.objects.search.' + props.objectsType, '');
  const [groupBy, setGroupBy] = useLocalStorage('shaPermissionedObjects.toolbox.objects.grouping.' + props.objectsType, '-');
  const [allItems, setAllItems] = useState<PermissionedObjectDto[]>([]);

  const { executeAction } = useConfigurableActionDispatcher();
  const allData = useAvailableConstantsData();

  const httpClient = useHttpClient();
  const [isFetchingData, setIsFetchingData] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const loadData = async (): Promise<void> => {
      try {
        const url = buildUrl(`/api/services/app/PermissionedObject/GetAllTree`, { type: props.objectsType });
        setIsFetchingData(true);
        const response = await httpClient.get<IAjaxResponse<PermissionedObjectDto[] | null>>(url);
        setIsFetchingData(false);
        if (isMounted) {
          const responseData = extractAjaxResponse(response.data);
          setAllItems(responseData ?? []);
        }
      } catch (error) {
        console.error('Failed to fetch data:', error);
        setIsFetchingData(false);
      }
    };

    void loadData();

    return () => {
      isMounted = false;
    };
  }, [props.objectsType, httpClient]);

  const [objectId, setObjectId] = useState<string>("");

  const findItem = (items: PermissionedObjectDto[], key: string): PermissionedObjectDto | undefined => {
    let res = undefined;
    let i = 0;
    while (!isDefined(res) && i < items.length) {
      const item = items[i];
      res = isDefined(item) && item.object === key
        ? item
        : undefined;
      if (!isDefined(res) && isDefined(item) && isDefined(item.children)) {
        res = findItem(item.children, key);
      }
      i++;
    }
    return res;
  };

  const actionsOwnerUid = props.formComponentId ?? "";
  const ownerFriendlyName = firstNonEmptyString(props.formComponentName, "Permissioned objects tree");

  useConfigurableActionImplementation<IUpdateItemArguments>(actionsOwnerUid, UpdateItemAction, {
    owner: ownerFriendlyName,
    executer: (arg) => {
      const item = isDefined(arg.object) ? findItem(allItems, arg.object) : undefined;
      if (isDefined(item)) {
        item.access = Number(arg.access);
        item.category = arg.category;
        item.description = arg.description ?? null;
        setAllItems([...allItems]);
        setSearchText('');
      }

      return Promise.resolve();
    },
  });

  useConfigurableActionImplementation<ISetGroupingArguments>(actionsOwnerUid, SetGroupingAction, {
    owner: ownerFriendlyName,
    executer: (arg) => {
      setGroupBy(arg.group ?? "");
      return Promise.resolve();
    },
  });

  useConfigurableActionImplementation<ISetSearchTextArguments>(actionsOwnerUid, SetSearchTextAction, {
    owner: ownerFriendlyName,
    executer: (arg) => {
      setSearchText(arg.searchText ?? "");
      return Promise.resolve();
    },
  });

  const onChangeAction = (selectedRow: PermissionedObjectDto): void => {
    if (isNotNullOrWhiteSpace(props.onSelectAction?.actionName)) {
      void executeAction({
        actionConfiguration: props.onSelectAction,
        argumentsEvaluationContext: { ...allData, selectedRow },
      });
    }
  };

  const onChangeHandler = (item: PermissionedObjectDto): void => {
    setObjectId(item.id ?? "");
    onChangeAction(item);
    if (isDefined(props.onChange))
      props.onChange(item.id);
  };

  const renderTitle = (item: PermissionedObjectDto): React.ReactNode => {
    const parent = isNotNullOrWhiteSpace(item.parent) ? allItems.find((x) => x.object === item.parent) : null;
    const access =
      item.access === 1 || (item.access === 2 && parent?.access === 1 /* Disabled*/)
        ? 1
        : item.access === 3 || (item.access === 2 && parent?.access === 3 /* Any authenticated*/)
          ? 3
          : item.access === 4 || (item.access === 2 && parent?.access === 4 /* Requires permissions*/)
            ? 4
            : item.access === 5 || (item.access === 2 && parent?.access === 5 /* Allow anonymous*/)
              ? 5
              : !isNotEmpty(props.defaultAccess)
                ? 5 // Allow anonymous
                : props.defaultAccess;
    const name = item.hardcoded === true
      ? <span style={{ fontWeight: 'bold' }}>{item.name}</span>
      : <>{item.name}</>;
    return (
      <>
        {(item.type === "Shesha.WebApi" ? <ApiOutlined /> : <InterfaceOutlined />)}
        <span
          className="sha-component-title"
          style={access === 1 ? { textDecoration: 'line-through', color: 'gray', paddingLeft: '10px' } : { paddingLeft: '10px' }}
        >
          {isNotEmpty(item.description) ? (<Tooltip title={item.description}>{name}</Tooltip>) : item.description}
          {!isNotNullOrWhiteSpace(item.description) && name}
        </span>
        {access === 4 && <span style={{ color: 'green' }}> (permissioned)</span>}
        {access === 5 && <span style={{ color: 'red' }}> (unsecured)</span>}

      </>
    );
  };

  return (
    <ShaSpin spinning={isFetchingData} tip="Fetching data...">
      <GrouppedObjectsTree<PermissionedObjectDto>
        items={allItems}
        openedKeys={openedKeys}
        searchText={(undefinedIfEmpty(searchText) ?? undefinedIfEmpty(props.searchText) ?? (''))}
        groupBy={groupBy}
        defaultSelected={objectId}
        isMatch={(item, searchText) => (
          item.name?.toLowerCase().includes(searchText.toLowerCase())
        )}
        setOpenedKeys={setOpenedKeys}
        onChange={onChangeHandler}
        onRenterItem={renderTitle}
      />
    </ShaSpin>
  );
};

export default PermissionedObjectsTree;
