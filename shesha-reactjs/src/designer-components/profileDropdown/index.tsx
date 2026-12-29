import { IConfigurableActionConfiguration, useConfigurableActionDispatcher } from '@/providers/configurableActionsDispatcher';
import { useAvailableConstantsData } from '@/providers/form/utils';
import { IFullAuditedEntity } from '@/publicJsApis/apis/entities';
import {
  ButtonGroupItemProps,
  IButtonGroup,
  IButtonGroupItemBase,
  isGroup,
  isItem,
} from '@/providers/buttonGroupConfigurator/models';
import { getStyle } from '@/providers/form/utils';
import { DownOutlined, LoginOutlined, UserOutlined } from '@ant-design/icons';
import { Avatar, Dropdown, Popover } from 'antd';
import { CSSProperties, useMemo, useState } from 'react';
import { getSettings } from './settingsForm';
import { useStyles } from './styles';
import { getMenuItem } from './utils';
import {
  getDynamicActionsItemsLevel,
  getItemsWithResolved,
  IDynamicItemsEvaluationStore,
  IResolvedDynamicItem,
} from '@/providers/dynamicActions/evaluator/utils';
import { SingleDynamicItemEvaluator } from '@/providers/dynamicActions/evaluator/singleDynamicItemEvaluator';
import ConditionalWrap from '@/components/conditionalWrapper';
import { migrateButtonGroupDynamicItems } from '../_common-migrations/migrateButtonGroupDynamicItems';
import { IConfigurableFormComponent, IToolboxComponent } from '@/interfaces/formDesigner';
import { FormIdentifier } from '@/providers/form/models';
import { useAuth } from '@/providers/auth';
import { useForm } from '@/providers/form';
import { useGlobalState } from '@/providers/globalState';
import { useSheshaApplication } from '@/providers/sheshaApplication';
import { ConfigurableForm } from '@/components/configurableForm';
import { isDefined, isNotEmpty } from '@/utils/nullables';
import { withFontFallback } from '@/designer-components/_settings/utils/font/utils';

interface IProfileDropdown extends IConfigurableFormComponent {
  items?: IButtonGroupItemBase[];
  subText?: string;
  subTextColor?: string;
  subTextFontSize?: string;
  subTextFontWeight?: string;
  subTextFontFamily?: string;
  subTextTextAlign?: CSSProperties['textAlign'];
  subTextStyle?: string;
  showUserInfo?: boolean;
  popOverTitle?: string;
  popOverFormId?: FormIdentifier;
  popOverContentStyle?: string;
}

const ProfileDropdown: IToolboxComponent<IProfileDropdown> = {
  themeGroup: 'inline',
  type: 'profileDropdown',
  name: 'Profile Dropdown',
  isInput: false,
  canBeJsSetting: false,
  icon: <UserOutlined />,
  getWrapperStyle: (model) => ({ style: { dimensions: { width: model.dimensions?.width } } }),
  Factory: ({ model }) => {
    const [numResolved, setNumResolved] = useState(0);

    const {
      subText,
      subTextColor,
      subTextFontSize,
      subTextFontWeight,
      subTextFontFamily,
      subTextTextAlign,
      subTextStyle,
      showUserInfo = false,
      popOverTitle,
      popOverFormId,
      popOverContentStyle,
    } = model;

    const { styles } = useStyles({
      subText,
    });
    const { loginInfo, logoutUser } = useAuth();
    const { formData } = useForm();
    const { globalState } = useGlobalState();
    const { executeAction } = useConfigurableActionDispatcher();
    const { anyOfPermissionsGranted } = useSheshaApplication();
    const allData = useAvailableConstantsData();

    const subTextStyling = {
      color: subTextColor,
      fontSize: subTextFontSize,
      fontWeight: subTextFontWeight,
      fontFamily: withFontFallback(subTextFontFamily),
      textAlign: subTextTextAlign,
      ...getStyle(subTextStyle, formData, globalState),
    };

    const evaluation = useMemo<IDynamicItemsEvaluationStore>(() => {
      const dynamicItems: IResolvedDynamicItem[] = [];
      const preparedItems = getDynamicActionsItemsLevel(model.items ?? [], (dynamicItem) => {
        dynamicItems.push(dynamicItem);
      });
      return {
        dynamicItems,
        items: preparedItems,
      };
    }, [model.items]);

    const finalItems = useMemo(() => {
      return getItemsWithResolved(evaluation.items, numResolved);
    }, [evaluation.items, numResolved]);

    const isVisibleBase = (item: ButtonGroupItemProps): boolean => {
      const { permissions, hidden } = item;
      if (hidden === true)
        return false;

      const granted = anyOfPermissionsGranted(permissions ?? ([]));
      return granted;
    };

    type ItemVisibilityFunc = (item: ButtonGroupItemProps) => boolean;

    const isGroupVisible = (group: IButtonGroup, itemVisibilityFunc: ItemVisibilityFunc): boolean => {
      if (!isVisibleBase(group))
        return false;

      if (group.hideWhenEmpty === true) {
        const firstVisibleItem = group.childItems?.find((item) => {
          // analyze buttons and groups only
          const isButton = isItem(item) && (item.itemSubType === 'button');
          return (isButton || isGroup(item)) && itemVisibilityFunc(item);
        });
        if (!isDefined(firstVisibleItem))
          return false;
      }

      return true;
    };

    const getIsVisible = (item: ButtonGroupItemProps): boolean => {
      return (isItem(item) && isVisibleBase(item)) || (isGroup(item) && isGroupVisible(item, getIsVisible));
    };

    // Custom execute function that includes dynamicItem in the context
    const executeActionWithDynamicContext = (actionConfiguration: IConfigurableActionConfiguration, dynamicItem?: IFullAuditedEntity): void => {
      if (isDefined(actionConfiguration)) {
        void executeAction({
          actionConfiguration,
          argumentsEvaluationContext: { ...allData, dynamicItem },
        });
      }
    };

    const menuItems = getMenuItem(finalItems, executeActionWithDynamicContext, getIsVisible);

    const accountMenuItems = [
      {
        key: 'logout',
        onClick: logoutUser,
        label: <><LoginOutlined /> Logout</>,
      },
    ];

    const onDynamicItemEvaluated = (): void => {
      setNumResolved((prev) => prev + 1);
    };

    if (model.hidden === true) return null;

    const popoverContent = isDefined(popOverFormId) ? (
      <div style={getStyle(popOverContentStyle, formData, globalState)}>
        <ConfigurableForm formId={popOverFormId} mode="readonly" />
      </div>
    ) : (
      <div>Select Popover Form</div>
    );

    return (
      <div className={styles.shaProfileDropdownWrapper}>
        {isNotEmpty(subText) ? (<div style={subTextStyling}>{subText}</div>) : subText}

        {evaluation.dynamicItems.map((item) => (
          <SingleDynamicItemEvaluator item={item} onEvaluated={onDynamicItemEvaluated} key={item.id} />
        ))}

        <div className={styles.shaProfileDropdown}>
          <ConditionalWrap
            condition={showUserInfo}
            wrap={(children) => {
              return (
                <Popover title={popOverTitle} content={popoverContent} placement="bottomRight">
                  {children}
                </Popover>
              );
            }}
          >
            <Dropdown menu={{ items: [...menuItems, ...accountMenuItems], className: styles.shaProfileMenu }} trigger={['click']}>
              <a className="ant-dropdown-link" onClick={(e) => e.preventDefault()}>
                {loginInfo?.fullName} <DownOutlined />
              </a>
            </Dropdown>
          </ConditionalWrap>
          <Avatar icon={<UserOutlined />} />
        </div>
      </div>
    );
  },
  settingsFormMarkup: getSettings,
  migrator: (m) => m
    .add<IProfileDropdown>(1, (prev) => (
      {
        ...prev, subTextFontWeight: 'normal',
        subTextFontFamily: 'Arial',
        subTextTextAlign: 'left',
        subTextColor: '#000000',
        subTextFontSize: '12px',
      }
    ))
    .add<IProfileDropdown>(2, (prev) => ({ ...prev, items: migrateButtonGroupDynamicItems(prev.items) })),

};

export default ProfileDropdown;
