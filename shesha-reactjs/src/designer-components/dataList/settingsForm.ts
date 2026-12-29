import { nanoid } from '@/utils/uuid';
import { FormLayout } from "antd/es/form/Form";
import { SettingsFormMarkupFactory } from '@/interfaces';

export const getSettings: SettingsFormMarkupFactory = ({ fbf, removeStyleRouter }) => {
  const commonTabId = nanoid();
  const appearanceTabId = nanoid();
  const eventsTabId = nanoid();
  const styleRouterId = nanoid();

  return {
    components: fbf()
      .addSearchableTabs({ propertyName: 'settingsTabs', parentId: 'root', label: 'Settings', hideLabel: true, labelAlign: 'right', size: 'small',
        tabs: [
          { key: 'common', title: 'Main', id: commonTabId,
            components: fbf(commonTabId)
              .addSettingsInput({ inputType: 'textField', propertyName: "componentName", label: "Component Name", validate: { required: true } })
              .addContextPropertyAutocomplete({ propertyName: 'propertyName', label: 'Property Name', size: 'small', validate: { required: true }, styledLabel: true })
              .addSettingsInput({ inputType: 'switch', propertyName: 'visible', label: 'Visible', jsSetting: true, layout: 'horizontal', permissionSettings: true })
              .stdDataSetPanel()
              .addSectionSeparator({ label: 'List Settings', containerStylingBoxJson: { _type: 'styleBox', marginTop: '8px', marginBottom: '16px' } })
              .addSettingsInput({ inputType: 'dropdown', propertyName: "formSelectionMode", label: "Form Selection Mode", jsSetting: false,
                dropdownOptions: [{ label: 'Name', value: 'name' }, { label: 'Dynamic', value: 'view' }, { label: 'Expression', value: 'expression' }],
              })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.formSelectionMode) !== "view";', _mode: 'code', _value: false },
                inputType: 'formTypeAutocomplete', propertyName: 'formType', label: 'Form Type', jsSetting: true })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.formSelectionMode) !== "name";', _mode: 'code', _value: false },
                inputType: 'formAutocomplete', propertyName: 'formId', label: 'Form', labelAlign: 'right', validate: { required: true } })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.formSelectionMode) !== "expression";', _mode: 'code', _value: false },
                inputType: 'codeEditor', propertyName: "formIdExpression", label: "Form Identifier Expression", jsSetting: false,
                description: "Enter code to get form identifier. You must return { name: string; module?: string; version?: number; } object. The global variable data is provided, and allows you to access the data of any form component, by using its API key.",
              })
              .addSettingsInput({ inputType: 'dropdown', propertyName: "selectionMode", label: "Selection Mode", jsSetting: true,
                dropdownOptions: [{ label: 'None', value: 'none' }, { label: 'Single', value: 'single' }, { label: 'Multiple', value: 'multiple' }],
              })
              .addSettingsInput({ propertyName: 'canAddInline', label: 'Can Add Inline', inputType: 'dropdown', jsSetting: true,
                dropdownOptions: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, { value: 'inherit', label: 'Inherit' }],
              })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.canAddInline) === "no" || getSettingValue(data?.formSelectionMode) === "view";', _mode: 'code', _value: false },
                inputType: 'formAutocomplete', propertyName: 'createFormId', label: 'Form', labelAlign: 'right', jsSetting: true, validate: { required: true } })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.canAddInline) === "no" || getSettingValue(data?.formSelectionMode) !== "view";', _mode: 'code', _value: false },
                inputType: 'formTypeAutocomplete', propertyName: 'createFormType', label: 'Form Type', jsSetting: true })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.canAddInline) === "no";', _mode: 'code', _value: false },
                inputType: 'endpointsAutocomplete', propertyName: 'customCreateUrl', label: 'Custom Create URL', jsSetting: true })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.canAddInline) === "no";', _mode: 'code', _value: false },
                inputType: 'codeEditor', propertyName: 'onNewListItemInitialize', label: 'New List Item Init', jsSetting: false, hideLabel: true,
                tooltip: 'Custom code to initialize new list items with default values or setup logic' })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.canAddInline) === "no";', _mode: 'code', _value: false },
                inputType: 'customDropdown', propertyName: 'modalWidth', label: 'Dialog Width', hideLabel: true, allowClear: true, jsSetting: true, customDropdownMode: 'single',
                customTooltip: 'You can use any unit (%, px, em, etc). px by default if without unit',
                dropdownOptions: [{ label: 'Small', value: '40%' }, { label: 'Medium', value: '60%' }, { label: 'Large', value: '80%' }],
              })
              .addSettingsInput({ propertyName: 'canEditInline', label: 'Can Edit Inline', inputType: 'dropdown', jsSetting: true,
                dropdownOptions: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, { value: 'inherit', label: 'Inherit' }],
              })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.canEditInline) === "no";', _mode: 'code', _value: false },
                inputType: 'switch', propertyName: "showEditIcons", label: "Show Edit Icon", jsSetting: true })
              .addSettingsInputRow({ hidden: { _code: 'return getSettingValue(data?.canEditInline) === "no";', _mode: 'code', _value: false },
                inputs: [{ propertyName: 'inlineEditMode', label: 'Edit Mode', type: 'dropdown',
                  dropdownOptions: [{ value: 'all-at-once', label: 'All at Once' }, { value: 'one-by-one', label: 'One by One' }],
                },
                { propertyName: 'inlineSaveMode', label: 'Save Mode', type: 'dropdown',
                  dropdownOptions: [{ value: 'auto', label: 'Auto' }, { value: 'manual', label: 'Manual' }],
                }],
              })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.canEditInline) === "no";', _mode: 'code', _value: false },
                inputType: 'endpointsAutocomplete', propertyName: 'customUpdateUrl', label: 'Custom Update URL', jsSetting: true })
              .addSettingsInput({ propertyName: 'canDeleteInline', label: 'Can Delete Inline', inputType: 'dropdown', jsSetting: true,
                dropdownOptions: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, { value: 'inherit', label: 'Inherit' }],
              })
              .addSettingsInput({ hidden: { _code: 'return getSettingValue(data?.canDeleteInline) === "no";', _mode: 'code', _value: false },
                inputType: 'endpointsAutocomplete', propertyName: 'customDeleteUrl', label: 'Custom Delete URL', jsSetting: true })
              .toJson(),
          },
          {
            key: 'events',
            title: 'Events',
            id: eventsTabId,
            components: fbf(eventsTabId)
              .addSettingsInput({ inputType: 'codeEditor', propertyName: 'onListItemSave', label: 'On List Item Save', jsSetting: false, hideLabel: true,
                templateSettings: {
                  useAsyncDeclaration: true,
                  functionName: 'onListItemSave',
                },
                tooltip: 'Custom business logic executed when saving list items (validation, calculations, etc.)',
              })
              .addConfigurableActionConfigurator({
                propertyName: "dblClickActionConfiguration",
                label: "On Double-Click",
                description: "Action to execute when a list item is double-clicked",
                jsSetting: false,
              })
              .addConfigurableActionConfigurator({
                propertyName: 'onListItemSaveSuccessAction',
                label: 'On List Item Save Success',
                hideLabel: false,
                description: 'Custom Action configuration executed when saving list items (validation, calculations, etc.)',
              })
              .addConfigurableActionConfigurator({
                propertyName: 'onRowDeleteSuccessAction',
                label: 'On List Item Delete Success',
                description: 'Custom business logic to be executed after successful deletion of a list item.',
                hideLabel: false,
              })
              .addConfigurableActionConfigurator({
                propertyName: 'onListItemClick',
                label: 'On List Item Click',
                description: 'Action to execute when a list item is clicked',
              })
              .addConfigurableActionConfigurator({
                propertyName: 'onListItemHover',
                label: 'On List Item Hover',
                description: 'Action to execute when hovering over a list item',
              })
              .stdConfigurableActionConfigurator('onListItemSelect', 'On List Item Select', 'Action to execute when a list item is selected (does not trigger on unselect)', undefined,
                'return (getSettingValue(data?.selectionMode) || "none") === "none";')
              .stdConfigurableActionConfigurator('onSelectionChange', 'On Selection Change', 'Action to execute when the selection changes (triggers on both select and unselect)', undefined,
                'return (getSettingValue(data?.selectionMode) || "none") === "none";')
              .toJson(),
          },
          {
            key: 'appearance',
            title: 'Appearance',
            id: appearanceTabId,
            components: fbf(appearanceTabId)
              .addPropertyRouter({ id: styleRouterId, componentName: 'propertyRouter1', label: 'Property router1', labelAlign: 'right',
                propertyRouteName: removeStyleRouter === true ? '' : { _mode: "code", _code: "    return contexts.canvasContext?.designerDevice || 'desktop';", _value: "" },
                components: fbf(styleRouterId)
                  .stdDimensionsPanel('dimensions')
                  .stdBorderPanel(removeStyleRouter !== true)
                  .stdBackgroundPanel(removeStyleRouter !== true, 'background')
                  .stdShadowPanel('shadow')
                  .stdMarginPaddingPanel('stylingBox')
                  .stdCustomStylePanel(removeStyleRouter !== true, 'style')
                  .stdCollapsiblePanel('Container Styles', (fbf) => fbf
                    .addSettingsInput({ inputType: 'dropdown', propertyName: "orientation", label: "Orientation", jsSetting: true,
                      dropdownOptions: [
                        { label: 'Vertical', value: 'vertical' },
                        { label: 'Horizontal', value: 'horizontal' },
                        { label: 'Wrap', value: 'wrap' },
                      ],
                    })
                    .addSettingsInput({ inputType: 'numberField', propertyName: 'gap', label: 'Gap', description: 'The gap between the datalist cards.', jsSetting: true })
                    .stdDimensionsPanel('container.dimensions', undefined, 'Dimensions')
                    .stdMarginPaddingPanel('container.stylingBox')
                    .stdCustomStylePanel(removeStyleRouter !== true, 'container.style', 'Custom Styles'))
                  .toJson(),
              })

            // new props
            // to remove

            // .addSettingsInputRow({
            //   id: nanoid(),
            //   inputs: [
            //     {
            //       id: nanoid(),
            //       type: 'textField',
            //       propertyName: "cardMinWidth",
            //       label: "Card Minimum Width",
            //       tooltip: "You can use any unit (%, px, em, etc)",
            //       hidden: { _code: 'return getSettingValue(data?.orientation) !== "wrap";', _mode: 'code', _value: false },
            //       jsSetting: false,
            //     },
            //     {
            //       id: nanoid(),
            //       type: 'textField',
            //       propertyName: "cardMaxWidth",
            //       label: "Card Maximum Width",
            //       tooltip: "You can use any unit (%, px, em, etc)",
            //       hidden: { _code: 'return getSettingValue(data?.orientation) !== "wrap";', _mode: 'code', _value: false },
            //       jsSetting: false,
            //     }
            //   ]
            // })
            // .addSettingsInputRow({
            //   id: nanoid(),
            //   inputs: [
            //     {
            //       id: nanoid(),
            //       type: 'textField',
            //       propertyName: "cardHeight",
            //       label: "Card Height",
            //       tooltip: "You can use any unit (%, px, em, etc)",
            //       hidden: { _code: 'return getSettingValue(data?.orientation) !== "wrap";', _mode: 'code', _value: false },
            //       jsSetting: false,
            //     },
            //     {
            //       id: nanoid(),
            //       type: 'textField',
            //       propertyName: "gap",
            //       label: "Gap",
            //       tooltip: "You can use any unit (%, px, em, etc)",
            //       hidden: { _code: 'return getSettingValue(data?.orientation) !== "wrap";', _mode: 'code', _value: false },
            //       jsSetting: false,
            //     }
            //   ]
            // })
            // .addSettingsInputRow({
            //   id: nanoid(),
            //   inputs: [
            //     {
            //       id: nanoid(),
            //       type: 'switch',
            //       propertyName: 'showBorder',
            //       label: "Show Border",
            //       hidden: { _code: 'return getSettingValue(data?.orientation) !== "wrap";', _mode: 'code', _value: false },
            //       jsSetting: false,
            //     }
            //   ]
            // })


              // legacy
              // .addSettingsInputRow({
              //   id: nanoid(),
              //   inputs: [{
              //     id: nanoid(),
              //     type: 'customDropdown',
              //     propertyName: "listItemWidth",
              //     parentId: appearanceTabId,
              //     label: "List Item Width",
              //     hidden: { _code: 'return getSettingValue(data?.orientation) !== "horizontal";', _mode: 'code', _value: false },
              //     jsSetting: true,
              //     customDropdownMode: 'single',
              //     dropdownOptions: [
              //       { label: '100%', value: '1' },
              //       { label: '50%', value: '0.5' },
              //       { label: '33%', value: '0.33' },
              //       { label: '25%', value: '0.25' },
              //       { label: '(Custom)', value: 'custom' },
              //     ],
              //   }]
              // })
              // .addSettingsInputRow({
              //   id: nanoid(),
              //   hidden: { _code: 'return getSettingValue(data?.orientation) !== "horizontal" || getSettingValue(data?.listItemWidth) !== "custom";', _mode: 'code', _value: false },
              //   inputs: [
              //     {
              //       id: nanoid(),
              //       type: 'numberField',
              //       propertyName: "customListItemWidth",
              //       label: "Custom List Item Width (px)",
              //       jsSetting: false,
              //     }
              //   ]
              // })
              .stdCollapsiblePanel('Group Styles', (fbf) => fbf
                .addSettingsInputRow({ hideLabel: true, inputs: [
                  { type: "switch", propertyName: "collapsible", label: "Collapsible", labelAlign: "right", jsSetting: true },
                  { type: "switch", propertyName: "collapseByDefault", label: "Collapsible By Default", labelAlign: "right", jsSetting: true },
                ] })
                .addSettingsInput({ inputType: 'codeEditor', propertyName: "groupStyle", label: "Header Style", jsSetting: false, hideLabel: true,
                  exposedVariables: [
                    { name: "data", description: "Selected form values", type: "object" },
                  ],
                }))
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
