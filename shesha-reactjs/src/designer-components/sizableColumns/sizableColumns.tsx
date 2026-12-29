import { getContainerName } from '@/components/formDesigner/containers/containerName';
import { IToolboxComponent } from '@/interfaces';
import { ISizableColumnComponentProps } from './interfaces';
import { BorderHorizontalOutlined } from '@ant-design/icons';
import { CSSProperties, Fragment, useMemo } from 'react';
import { IInputStyles, StyleBoxValue, useFormData, useGlobalState } from '@/providers';
import ComponentsContainer from '@/components/formDesigner/containers/componentsContainer';
import { getLayoutStyle, getStyle, pickStyleFromModel } from '@/providers/form/utils';
import { migrateCustomFunctions, migratePropertyName } from '@/designer-components/_common-migrations/migrateSettings';
import ParentProvider from '@/providers/parentProvider/index';
import { SizableColumns } from '@/components/sizableColumns';
import { migrateFormApi } from '../_common-migrations/migrateFormApi1';
import { removeComponents } from '../_common-migrations/removeComponents';
import { getDimensionsStyle } from '../_settings/utils/dimensions/utils';
import { getBorderStyle } from '../_settings/utils/border/utils';
import { getShadowStyle } from '../_settings/utils/shadow/utils';
import { ValidationErrors } from '@/components/validationErrors';
import { jsonSafeParse, removeUndefinedProps } from '@/utils/object';
import { isValidGuid } from '@/components/formDesigner/components/utils';
import { migratePrevStyles } from '../_common-migrations/migrateStyles';
import { defaultStyles } from './utils';
import { getSettings } from './settingsForm';
import { isDefined, isNotNullOrWhiteSpace, undefinedIfEmpty } from '@/utils/nullables';
import { useDeepCompareMemo } from '@/hooks';
import { useBackgroundStyles } from '../_settings/utils/background/useBackground';

const SizableColumnsComponent: IToolboxComponent<ISizableColumnComponentProps> = {
  showInThemeEditor: false,
  type: 'sizableColumns',
  isInput: false,
  name: 'SizableColumns',
  isHidden: true,
  icon: <BorderHorizontalOutlined />,
  Factory: ({ model }) => {
    const { data } = useFormData();
    const { globalState } = useGlobalState();
    const { columns } = model;
    const style = { ...getLayoutStyle(model, { data, globalState }), display: 'flex' };

    const dimensions = model.dimensions;
    const border = model.border;
    const shadow = model.shadow;
    const background = model.background;
    const jsStyle = useDeepCompareMemo(() => {
      return getStyle(model.style, data);
    }, [model.style, data]);


    const dimensionsStyles = useMemo(() => getDimensionsStyle(dimensions), [dimensions]);
    const borderStyles = useMemo(() => getBorderStyle(border, jsStyle), [border, jsStyle]);
    const backgroundStyles = useBackgroundStyles({ background, jsStyle });
    const shadowStyles = useMemo(() => getShadowStyle(shadow), [shadow]);

    if (model.hidden === true) return null;

    if (isDefined(background) && background.type === 'storedFile' && isNotNullOrWhiteSpace(background.storedFile?.id) && !isValidGuid(background.storedFile.id)) {
      return <ValidationErrors error="The provided StoredFileId is invalid" />;
    }
    const styling = jsonSafeParse<StyleBoxValue>(undefinedIfEmpty(model.stylingBox) ?? ('{}'));
    const stylingBoxAsCSS = pickStyleFromModel(styling);
    const additionalStyles: CSSProperties = removeUndefinedProps({
      ...style,
      ...stylingBoxAsCSS,
      ...dimensionsStyles,
      ...borderStyles,
      ...backgroundStyles,
      ...shadowStyles,
    });

    const finalStyle = removeUndefinedProps({ ...additionalStyles, fontWeight: Number(model.font?.weight?.split(' - ')[0]) || 400 });

    return (
      <ParentProvider
        name={`Columns-${model.id}`}
        model={model}
      >
        <SizableColumns
          key={`split-${columns?.length}`}
          cursor="col-resize"
          style={finalStyle}
          sizes={columns?.map((col) => col.size)}
        >
          {isDefined(columns) ? (columns.map((col, index) => (
            <Fragment key={col.id}>
              <ComponentsContainer
                containerId={col.id}
                name={getContainerName(model, `Column ${index + 1}`)}
                dynamicComponents={model.isDynamic === true ? col.components : []}
              />
            </Fragment>
          ))) : columns}

        </SizableColumns>
      </ParentProvider>
    );
  },
  initModel: (model) => {
    const { dimensions, ...rest } = defaultStyles();
    const tabsModel: ISizableColumnComponentProps = {
      ...model,
      ...rest,
    };

    return tabsModel;
  },
  settingsFormMarkup: getSettings,
  migrator: (m) => m
    .add<ISizableColumnComponentProps>(0, (prev) => migratePropertyName(migrateCustomFunctions(prev)) as ISizableColumnComponentProps)
    .add<ISizableColumnComponentProps>(1, (prev) => ({ ...migrateFormApi.properties(prev) }))
    .add<ISizableColumnComponentProps>(2, (prev) => removeComponents(prev))
    .add<ISizableColumnComponentProps>(3, (prev) => {
      const columns = (isDefined(prev.columns) ? prev.columns : []).map((c) => ({
        ...c,
        components: c.components.map((c) => ({
          ...c,
          propertyName: undefinedIfEmpty(c.propertyName) ?? (c.id),
        })),
      }));

      return {
        ...prev,
        columns,
      };
    })
    .add<ISizableColumnComponentProps>(4, (prev) => {
      const styles: IInputStyles = {
        size: prev.size,
        width: prev.width,
        height: prev.height,
        hideBorder: prev.hideBorder,
        borderSize: prev.borderSize,
        borderRadius: prev.borderRadius,
        borderColor: prev.borderColor,
        backgroundColor: prev.backgroundColor,
        stylingBox: prev.stylingBox,
      };
      return { ...prev, desktop: { ...styles }, tablet: { ...styles }, mobile: { ...styles } };
    })
    .add<ISizableColumnComponentProps>(5, (prev) => ({ ...migratePrevStyles<ISizableColumnComponentProps>(prev, defaultStyles()) })),
  customContainerNames: ['columns'],
};

export default SizableColumnsComponent;
