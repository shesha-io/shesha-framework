import { nanoid } from "@/utils/uuid";
import { FormLayout } from "antd/lib/form/Form";
import { SettingsFormMarkupFactory } from "@/interfaces";
import { GetAvailableConstantsFunc } from "@/designer-components/codeEditor/interfaces";

// constants exposed to the row event handlers in addition to the standard ones
const rowEventConstants: GetAvailableConstantsFunc = ({ metadataBuilder }) => Promise.resolve(
  metadataBuilder.object('constants')
    .addAllStandard()
    .addObject('selectedRow', 'Row the event was raised for', (b) => b
      .addString('id', 'Row id')
      .addNumber('index', 'Row index')
      .addObject('row', 'Row data', undefined))
    .addObject('row', 'Row data', undefined)
    .addNumber('rowIndex', 'Row index')
    .build(),
);

const selectionChangeConstants: GetAvailableConstantsFunc = ({ metadataBuilder }) => Promise.resolve(
  metadataBuilder.object('constants')
    .addAllStandard()
    .addArray('selectedIds', 'Ids of the selected rows')
    .build(),
);

export const getSettings: SettingsFormMarkupFactory = ({ fbf, removeStyleRouter }) => {
  const commonTabId = nanoid();
  const eventsTabId = nanoid();
  const appearanceTabId = nanoid();
  const styleRouterId = nanoid();

  return {
    components: fbf()
      .addSearchableTabs({ propertyName: 'settingsTabs', parentId: 'root', label: 'Settings', hideLabel: true, labelAlign: 'right', size: 'small',
        tabs: [
          { key: 'main', title: 'Main', id: commonTabId,
            components: fbf(commonTabId)
              .addSettingsInput({ propertyName: 'componentName', label: 'Component Name', inputType: 'textField', validate: { required: true }, jsSetting: false })
              .addContextPropertyAutocomplete({ propertyName: 'propertyName', label: 'Property Name', size: 'small', validate: { required: true }, styledLabel: true })
              .stdVisibleEditableInputs('full')
              .stdDataSetPanel()
              .addSectionSeparator({ label: 'Table Settings', containerStylingBoxJson: { _type: 'styleBox', marginTop: '8px', marginBottom: '16px' } })
              .addSettingsInputRow({ inputs: [
                { propertyName: 'items', label: 'Customize Columns', type: 'columnsConfig', jsSetting: true },
                { propertyName: 'showExpandedView', label: 'Show Expanded View', type: 'switch', tooltip: 'Limited to default display components',
                  description: 'Limited to default display components', jsSetting: true },
              ] })
              .addSettingsInputRow({ inputs: [
                { propertyName: 'freezeHeaders', label: 'Freeze Headers', type: 'switch', jsSetting: true },
                { propertyName: 'selectionMode', label: 'Selection Mode', type: 'dropdown', jsSetting: true, tooltip: 'Controls how rows can be selected in the table',
                  dropdownOptions: [{ value: 'none', label: 'None' }, { value: 'single', label: 'Single' }, { value: 'multiple', label: 'Multiple' }],
                },
              ] })
              .addSettingsInput({ propertyName: 'canEditInline', label: 'Can Edit Inline', inputType: 'dropdown', jsSetting: true,
                dropdownOptions: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, { value: 'inherit', label: 'Inherit' }, { value: 'js', label: 'Expression' }],
              })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.canEditInline) !== "js";', _mode: 'code', _value: false },
                inputType: 'codeEditor', propertyName: 'canEditInlineExpression', label: 'Can Edit Inline Expression',
                description: 'Return true to enable inline editing and false to disable.' })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.canEditInline) === "no";', _mode: 'code', _value: false },
                inputType: 'dropdown', propertyName: 'inlineEditMode', label: 'Row Edit Mode',
                dropdownOptions: [{ value: 'one-by-one', label: 'One by one' }, { value: 'all-at-once', label: 'All at once' }],
              })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.canEditInline) === "no";', _mode: 'code', _value: false },
                inputType: 'dropdown', propertyName: 'inlineSaveMode', label: 'Save Mode',
                dropdownOptions: [{ value: 'auto', label: 'Auto' }, { value: 'manual', label: 'Manual' }],
              })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.canEditInline) === "no";', _mode: 'code', _value: false },
                inputType: 'endpointsAutocomplete', propertyName: 'customUpdateUrl', label: 'Custom Update URL' })
              .addSettingsInput({ propertyName: 'canAddInline', label: 'Can Add Inline', inputType: 'dropdown', jsSetting: true,
                dropdownOptions: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, { value: 'inherit', label: 'Inherit' }, { value: 'js', label: 'Expression' }],
              })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.canAddInline) !== "js";', _mode: 'code', _value: false },
                inputType: 'codeEditor', propertyName: 'canAddInlineExpression', label: 'Can Add Inline Expression',
                description: 'Return true to enable inline creation of new rows and false to disable.' })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.canAddInline) === "no";', _mode: 'code', _value: false },
                inputType: 'dropdown', propertyName: 'newRowCapturePosition', label: 'New Row Capture Position',
                dropdownOptions: [{ value: 'top', label: 'Top' }, { value: 'bottom', label: 'Bottom' }],
              })
              .addSettingsInput({ hidden: { _code: 'return true;', _mode: 'code', _value: true },
                inputType: 'dropdown', propertyName: 'newRowInsertPosition', label: 'New Row Insert Position',
                dropdownOptions: [{ value: 'top', label: 'Top' }, { value: 'bottom', label: 'Bottom' }],
              })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.canAddInline) === "no";', _mode: 'code', _value: false },
                inputType: 'endpointsAutocomplete', propertyName: 'customCreateUrl', label: 'Custom Create URL' })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.canAddInline) === "no";', _mode: 'code', _value: false },
                inputType: 'codeEditor', propertyName: 'onNewRowInitialize', label: 'New Row Init',
                tooltip: 'Allows configurators to specify logic to initialise the object bound to a new row.',
                description: 'Specify logic to initialise the object bound to a new row. This handler should return an object or a Promise<object>.',
              })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.canAddInline) === "no" && getSettingValue(data?.canEditInline) === "no";', _mode: 'code', _value: false },
                inputType: 'codeEditor', propertyName: 'onRowSave', label: 'On Row Save',
                tooltip: 'Custom business logic to be executed on saving of new/updated row (e.g. custom validation / calculations). This handler should return an object or a Promise<object>.',
                description: 'Allows custom business logic to be executed on saving of new/updated row (e.g. custom validation / calculations).',
                templateSettings: { useAsyncDeclaration: true, functionName: 'onRowSave' },
              })
              .addSettingsInput({ propertyName: 'canDeleteInline', label: 'Can Delete Inline', inputType: 'dropdown', jsSetting: true,
                dropdownOptions: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, { value: 'inherit', label: 'Inherit' }, { value: 'js', label: 'Expression' }],
              })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.canDeleteInline) !== "js";', _mode: 'code', _value: false },
                inputType: 'codeEditor', propertyName: 'canDeleteInlineExpression', label: 'Can Delete Inline Expression',
                description: 'Return true to enable inline deletion and false to disable.',
              })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.canDeleteInline) === "no";', _mode: 'code', _value: false },
                inputType: 'endpointsAutocomplete', propertyName: 'customDeleteUrl', label: 'Custom Delete URL' })
              .toJson(),
          },
          { key: 'events', title: 'Events', id: eventsTabId,
            components: fbf(eventsTabId)
              .stdConfigurableActionConfigurator('onRowClick', 'On Row Click', 'Action to execute when a row is clicked', rowEventConstants)
              .stdConfigurableActionConfigurator('onRowDoubleClick', 'On Row Double-Click', 'Action to execute when a row is double-clicked', rowEventConstants)
              .stdConfigurableActionConfigurator('onRowHover', 'On Row Hover', 'Action to execute when hovering over a row', rowEventConstants)
              .stdConfigurableActionConfigurator('onRowSelect', 'On Row Select', 'Action to execute when a row is selected', rowEventConstants,
                'return getSettingValue(data?.selectionMode) === "none";')
              .stdConfigurableActionConfigurator('onSelectionChange', 'On Selection Change', 'Action to execute when the selection changes', selectionChangeConstants,
                'return getSettingValue(data?.selectionMode) === "none";')
              .stdConfigurableActionConfigurator('onRowSaveSuccessAction', 'On Row Save Success', 'Custom business logic to be executed after successfull saving of new/updated row.')
              .stdConfigurableActionConfigurator('onRowDeleteSuccessAction', 'On Row Delete Success', 'Custom business logic to be executed after successfull deletion of a row.')
              .toJson(),
          },
          { key: 'appearance', title: 'Appearance', id: appearanceTabId,
            components: fbf(appearanceTabId)
              .stdCollapsiblePanel('Header Styles', (fbf) => fbf
                .stdFontControls('headerFont', undefined, 'Font', false)
                .addSettingsInput({ propertyName: 'headerBackgroundColor', label: 'Background Color', inputType: 'colorPicker', tooltip: 'Background color for table headers. Default: #fafafa', jsSetting: true }))
              .stdCollapsiblePanel('Table Body Styles', (fbf) => fbf
                .stdCollapsiblePanel('Cell Padding', (fbf) => fbf
                  .addSettingsInputRow({ inputs: [
                    { propertyName: 'rowPaddingTop', label: 'Top', type: 'textField', tooltip: 'Top padding for table rows (e.g., 8px, 1rem, 0.5em)', jsSetting: true },
                    { propertyName: 'rowPaddingRight', label: 'Right', type: 'textField', tooltip: 'Right padding for table rows (e.g., 12px, 1rem, 0.5em)', jsSetting: true },
                  ] })
                  .addSettingsInputRow({ inputs: [
                    { propertyName: 'rowPaddingBottom', label: 'Bottom', type: 'textField', tooltip: 'Bottom padding for table rows (e.g., 8px, 1rem, 0.5em)', jsSetting: true },
                    { propertyName: 'rowPaddingLeft', label: 'Left', type: 'textField', tooltip: 'Left padding for table rows (e.g., 12px, 1rem, 0.5em)', jsSetting: true },
                  ] })))
              .stdCollapsiblePanel('Action Column Icons', (fbf) => fbf
                .addSettingsInputRow({ inputs: [
                  { propertyName: 'actionIconSize', label: 'Icon Size', type: 'textField', tooltip: 'Size of action column icons (e.g., 16px, 1.2em). Inherits from table font size if not specified.', jsSetting: true },
                  { propertyName: 'actionIconColor', label: 'Icon Color', type: 'colorPicker', tooltip: 'Color of action column icons', jsSetting: true },
                ] }))
              .addPropertyRouter({ id: styleRouterId, componentName: 'propertyRouter1', label: 'Property router1', labelAlign: 'right',
                propertyRouteName: removeStyleRouter === true ? '' : { _mode: "code", _code: "    return contexts.canvasContext?.designerDevice || 'desktop';", _value: "" },
                components: fbf(styleRouterId)
                  .stdFontPanel(removeStyleRouter !== true, 'font')
                  .stdDimensionsPanel('dimensions')
                  .stdDimensionsPanel('rowDimensions', ['width', 'minWidth', 'maxWidth'], 'Row Dimensions')
                  .stdBackgroundPanel(removeStyleRouter !== true, 'background')
                  .stdShadowPanel('shadow')
                  .stdMarginPaddingPanel('stylingBox')
                  .stdCollapsiblePanel('Table Specific', (fbf) => fbf
                    .addSettingsInputRow({ inputs: [
                      { propertyName: 'striped', label: 'Striped Rows', type: 'switch', tooltip: 'Enable alternating row colors. Default: enabled', jsSetting: true },
                      { propertyName: 'hoverHighlight', label: 'Hover Highlight', type: 'switch', tooltip: 'Highlight rows on hover. Default: enabled', jsSetting: true },
                    ] })
                    .addSettingsInputRow({ inputs: [
                      { propertyName: 'rowBackgroundColor', label: 'Row Background', type: 'colorPicker', tooltip: 'Default background color for table rows', jsSetting: true },
                      { propertyName: 'rowAlternateBackgroundColor', label: 'Alternate Background', type: 'colorPicker', tooltip: 'Background color for alternate rows (when striped is enabled). Default: #f5f5f5', jsSetting: true },
                    ] })
                    .addSettingsInputRow({ inputs: [
                      { propertyName: 'rowHoverBackgroundColor', label: 'Hover Background', type: 'colorPicker', tooltip: 'Background color when hovering over rows', jsSetting: true },
                      { propertyName: 'rowSelectedBackgroundColor', label: 'Selected Background', type: 'colorPicker', tooltip: 'Background color for selected rows', jsSetting: true,
                        hidden: { _code: 'return getSettingValue(data?.selectionMode) === "none";', _mode: 'code', _value: false },
                      },
                    ] })
                    .addSettingsInput({ propertyName: 'sortableIndicatorColor', label: 'Sort Indicator Color', inputType: 'colorPicker', tooltip: 'Color for sortable column indicators', jsSetting: true }))
                  .stdCollapsiblePanel('Cell Styling', (fbf) => fbf
                    .addSettingsInputRow({ inputs: [
                      { propertyName: 'cellBorderColor', label: 'Cell Border Color', type: 'colorPicker', tooltip: 'Border color for table cells', jsSetting: true },
                      { propertyName: 'cellBorders', label: 'Show Cell Borders', type: 'switch', tooltip: 'Show borders around cells', jsSetting: true },
                    ] })
                    .addSettingsInput({ propertyName: 'rowDividers', label: 'Row Dividers', inputType: 'switch', tooltip: 'Show horizontal dividing lines between rows', jsSetting: true }))
                  .stdCollapsiblePanel('Custom Styles', (fbf) => fbf
                    .addSettingsInput({ inputType: 'codeEditor', propertyName: 'containerStyle', label: 'Container Style', tooltip: 'Custom CSS styles for the table container/wrapper', description: 'The style that will be applied to the table container/wrapper' })
                    .addSettingsInput({ inputType: 'codeEditor', propertyName: 'tableStyle', label: 'Table Style', tooltip: 'Custom CSS styles for the table element', description: 'The style that will be applied to the table' }))
                  .toJson(),
              })
              .stdCollapsiblePanel('Empty State', (fbf) => fbf
                .addSettingsInput({ propertyName: 'noDataIcon', label: 'Icon', inputType: 'iconPicker', jsSetting: true })
                .addSettingsInput({ propertyName: 'noDataText', label: 'Primary Text', inputType: 'textField', jsSetting: true })
                .addSettingsInput({ propertyName: 'noDataSecondaryText', label: 'Secondary Text', inputType: 'textField', jsSetting: true }))
              .toJson(),
          },
        ],
      })
      .toJson(),
    formSettings: {
      isSettingsForm: true,
      colon: false,
      layout: 'vertical' as FormLayout,
      labelCol: { span: 24 },
      wrapperCol: { span: 24 },
    },
  };
};
