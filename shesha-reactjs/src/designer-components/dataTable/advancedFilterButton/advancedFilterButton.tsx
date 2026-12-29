import { Badge, Tooltip } from 'antd';
import { FCUnwrapped, useDataTableStoreOrUndefined } from '@/providers';
import { useStyles } from './style';
import { ButtonType } from 'antd/es/button/buttonHelpers';
import { IAdvancedFilterButtonComponentProps } from './types';
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';
import ConfigurableButton from '@/designer-components/button/configurableButton';
import classNames from 'classnames';
import { useDataset } from '@/providers/datasetManager/hooks';

const splitByCapitalLetters = (str: string): string[] => {
  return isNullOrWhiteSpace(str)
    ? []
    : str
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
      .split(' ');
};

const getIconName = (icon: string | undefined, hasFilters: boolean): string | undefined => {
  if (isNullOrWhiteSpace(icon))
    return undefined;

  const splitIconName = splitByCapitalLetters(icon);
  splitIconName.pop();
  splitIconName.push(hasFilters ? 'Filled' : 'Outlined');
  const iconName = splitIconName.join('');
  return iconName;
};

export const AdvancedFilterButton: FCUnwrapped<IAdvancedFilterButtonComponentProps> = (props) => {
  const { styles } = useStyles(props);
  const tableContext = useDataTableStoreOrUndefined();
  const dataset = useDataset(props.datasetId);
  const store = dataset ?? tableContext;

  if (!isDefined(store)) {
    return null;
  }

  const {
    isAdvancedFilterVisible,
    toggleAdvancedFilter,
    tableFilter,
  } = store;

  const filterColumns = tableFilter.map((filter) => filter.columnId);
  const hasFilters = filterColumns.length > 0 || isAdvancedFilterVisible;

  // Handle custom 'ghost' buttonType by converting to Ant Design's ghost prop pattern
  const isGhostType = props.buttonType === 'ghost';

  const iconName = getIconName(props.icon, hasFilters);
  const filterIcon = iconName ?? (hasFilters ? 'FilterFilled' : 'FilterOutlined');

  const actualButtonType = isGhostType ? 'default' : (props.buttonType as ButtonType);

  const { marginTop, marginRight, marginBottom, marginLeft, ...padding } = props.stylingBoxJson ?? { _type: 'styleBox' };

  return (
    <div className={classNames(styles.buttonContainer, { disabled: props.disabled, active: isAdvancedFilterVisible })}>
      <Tooltip title={props.tooltip}>
        <Badge
          count={tableFilter.length}
          color={styles.primaryColor}
          size="small"
          title={filterColumns.join('  ')}
        >
          <ConfigurableButton
            {...props}
            buttonType={actualButtonType}
            icon={filterIcon}
            tooltip={filterColumns.join('  ')}
            onClick={() => toggleAdvancedFilter(!isAdvancedFilterVisible)}
            disabled={props.disabled}
            stylingBoxJson={padding}
          />
        </Badge>
      </Tooltip>
    </div>
  );
};
