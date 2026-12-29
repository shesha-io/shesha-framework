import classNames from 'classnames';
import { FC, useMemo, useRef } from 'react';
import * as React from 'react';
import { IQueryBuilderProps } from './interfaces';
import { usePrevious } from 'react-use';
import { useStyles } from './styles/styles';
import {
  Query,
  Builder,
  Utils as QbUtils,
  ImmutableTree,
  Config,
  BuilderProps,
  Utils,
  JsonLogicTree,
} from '@react-awesome-query-builder/antd';

import { isDefined } from '@/utils/nullables';

interface IQueryBuilderContentProps extends IQueryBuilderProps {
  qbConfig: Config;
}

const loadJsonLogic = (jlValue: JsonLogicTree, config: Config): ImmutableTree | undefined => {
  try {
    return QbUtils.loadFromJsonLogic(jlValue, config);
  } catch (error) {
    console.error('failed to parse JsonLogic expression', { error, jlValue, config });
    return undefined;
  }
};

export const QueryBuilderContent: FC<IQueryBuilderContentProps> = ({
  showActionBtnOnHover = true,
  onChange,
  value,
  qbConfig,
}) => {
  const { styles } = useStyles();
  // `value` is the JsonLogic tree, while `onChange` emits a full JsonLogicResult.
  // Track the tree (not the result) so a locally-originated change isn't mistaken for an external one.
  const lastLocallyChangedValue = useRef(value);
  const changedOutside = value !== lastLocallyChangedValue.current;
  const prevValue = usePrevious(value);
  const prevTree = useRef<ImmutableTree | undefined>(undefined);

  const tree = useMemo<ImmutableTree | undefined>(() => {
    const needRebuildTree = value !== prevValue && changedOutside;

    if (!needRebuildTree && isDefined(prevTree.current))
      return prevTree.current;

    const loadedTree = isDefined(value)
      ? loadJsonLogic(value, qbConfig)
      : QbUtils.loadTree({ id: QbUtils.uuid(), type: 'group' });

    const checkedTree = isDefined(loadedTree) ? Utils.Validation.sanitizeTree(loadedTree, qbConfig).fixedTree : undefined;

    prevTree.current = checkedTree;
    lastLocallyChangedValue.current = value;

    return checkedTree;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const renderBuilder = (props: BuilderProps): React.JSX.Element => {
    return (
      <div className="query-builder-container">
        <div className={classNames('query-builder', { 'qb-lite': showActionBtnOnHover })}>
          <Builder {...props} />
        </div>
      </div>
    );
  };

  const handleChange = (_tree: ImmutableTree, _config: Config): void => {
    if (isDefined(onChange)) {
      const jsonLogicResult = QbUtils.jsonLogicFormat(_tree, _config);

      lastLocallyChangedValue.current = jsonLogicResult.logic;
      onChange(jsonLogicResult);
    }
  };

  return (
    <div className={styles.shaQueryBuilder}>
      {isDefined(tree) ? (<Query {...qbConfig} value={tree} onChange={handleChange} renderBuilder={renderBuilder} />) : tree}
    </div>
  );
};
