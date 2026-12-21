import { FormBuilderFactory } from "@/form-factory/interfaces";
import { FormMarkupWithSettings } from "@/providers/form/models";
import { isDefined } from "@/utils/nullables";
import { getStringPropertyOrUndefined } from "@/utils/object";

export const getColumnSettings = (fbf: FormBuilderFactory, data?: object): FormMarkupWithSettings => {
  const dataType = isDefined(data) ? getStringPropertyOrUndefined(data, "type") : undefined;
  return {
    components: fbf()
      .addSearchableTabs({ id: "searchableTabs1", propertyName: "settingsTabs", parentId: "root", label: "Settings", hideLabel: true, labelAlign: "right", size: "small",
        tabs: [{ key: "main", title: "Main", id: "main",
          components: [...fbf("main")
            .addSettingsInput({ inputType: "dropdown", propertyName: "columnType", label: "Type", labelAlign: "right",
              dropdownOptions: [
                { label: "Action", value: "action" },
                { label: "CRUD operations", value: "crud-operations" },
                { label: "Data", value: "data" },
                { label: "Calculated", value: "calculated" },
                { label: "Form", value: "form" },
              ],
              validate: { required: true },
            })
            .addSettingsInput({ inputType: "propertyAutocomplete", propertyName: "propertyName", label: "Property Name", labelAlign: "right",
              visibleJs: "return getSettingValue(data?.columnType) === 'data';",
            })
            .addSettingsInput({ inputType: "textField", propertyName: "propertyName", label: "Property Name", labelAlign: "right",
              visibleJs: "return getSettingValue(data?.columnType) === 'calculated';",
            })
            .addSettingsInput({ inputType: "codeEditor", propertyName: "calcExpression", label: "Expression", language: "typescript", wrapInTemplate: true,
              templateSettings: { functionName: "customVisibility" }, visibleJs: "return getSettingValue(data?.columnType) === 'calculated';",
            })
            .addSettingsInput({ inputType: "propertyAutocomplete", propertyName: "propertiesNames", label: "Properties to Fetch", labelAlign: "right", mode: "multiple",
              visibleJs: "return getSettingValue(data?.columnType) === 'form';",
            })
            .addSettingsInputRow({ propertyName: "captionTooltipRow", label: "Caption & Tooltip", labelAlign: "right",
              inputs: [
                { type: "textField", propertyName: "caption", label: "Caption", labelAlign: "right" },
                { type: "textArea", propertyName: "description", label: "Tooltip", labelAlign: "right", visibleJs: "return getSettingValue(data?.columnType) === 'data' || getSettingValue(data?.columnType) === 'calculated';" },
              ],
            })
            .stdContainer((f) => f
              .addSettingsInput({ inputType: "iconPicker", propertyName: "icon", label: "Icon", labelAlign: "right" })
              .addConfigurableActionConfigurator({ propertyName: "actionConfiguration", label: "Action Configuration" }),
            "return getSettingValue(data?.columnType) === 'action';",
            )
            .stdContainer((f) => f
              .addSettingsInput({ inputType: "componentSelector", propertyName: "displayComponent", label: "Display Component", componentType: "output",
                noSelectionItemText: "Default", noSelectionItemValue: "[default]", propertyAccessor: "{{data.propertyName}}", hidden: dataType === 'entityPicker',
              })
              .addSettingsInput({ inputType: "componentSelector", propertyName: "editComponent", label: "Edit Component", componentType: "input",
                noSelectionItemText: "Not Editable", noSelectionItemValue: "[not-editable]", propertyAccessor: "{{data.propertyName}}", hidden: dataType === 'entityPicker',
              })
              .addSettingsInput({ inputType: "componentSelector", propertyName: "createComponent", label: "Create Component", componentType: "input",
                noSelectionItemText: "Not Editable", noSelectionItemValue: "[not-editable]", propertyAccessor: "{{data.propertyName}}", hidden: dataType === 'entityPicker',
              }),
            "return getSettingValue(data?.columnType) === 'data';",
            )
            .addSettingsInput({ inputType: "componentSelector", propertyName: "displayComponent", label: "Display Component", componentType: "output",
              noSelectionItemText: "Default", noSelectionItemValue: "[default]", propertyAccessor: "{{data.propertyName}}", hidden: dataType === 'entityPicker',
              visibleJs: "return getSettingValue(data?.columnType) === 'calculated';",
            })
            .stdContainer((f) => f
              .addSettingsInput({ inputType: "formAutocomplete", propertyName: "displayFormId", label: "Display Form" })
              .addSettingsInput({ inputType: "formAutocomplete", propertyName: "createFormId", label: "Create Form" })
              .addSettingsInput({ inputType: "formAutocomplete", propertyName: "editFormId", label: "Edit Form" }),
            "return getSettingValue(data?.columnType) === 'form';",
            )
            .addSettingsInputRow({ propertyName: "allowSortingContainer", visibleJs: "return getSettingValue(data?.columnType) !== 'form';", labelAlign: "right",
              inputs: [
                { type: "settingsInput", inputType: "radio", propertyName: "anchored", label: "Anchored", jsSetting: true, allowDeselect: true,
                  buttonGroupOptions: [{ title: "Left", value: "left", icon: "LeftOutlined" }, { title: "Right", value: "right", icon: "RightOutlined" }],
                },
                { type: "settingsInput", inputType: "switch", propertyName: "allowSorting", label: "Allow Sorting", jsSetting: true },
              ] })
            .addSettingsInputRow({ propertyName: "isVisibleAnchoredRow", label: "Hide & Anchored", labelAlign: "right",
              inputs: [
                { type: "codeEditor", propertyName: "customVisibility", label: "Custom Visibility",
                  description: "Enter custom visibility code. You must return true to show the component. The global variable data is provided, and allows you to access the data of any form component, by using its API key.",
                  language: "typescript", wrapInTemplate: true, templateSettings: { functionName: "customVisibility" },
                },
                { type: "switch", propertyName: "isVisible", label: "Visible", labelAlign: "right", jsSetting: true },
              ] })
            .toJson(),
          ] },
        { key: 'appearance', forceRender: true, title: 'Appearance', id: 'appearance',
          components: [...fbf('appearance')
            .stdCollapsiblePanel('Dimensions', (f) => f
              .addSettingsInputRow({ inputs: [
                { type: "numberField", propertyName: "minWidth", label: "Min Width", labelAlign: "right", icon: "minWidthIcon", tooltip: "You can use any unit (%, px, em, etc). px by default if without unit" },
                { type: "numberField", propertyName: "maxWidth", label: "Max Width", labelAlign: "right", icon: "maxWidthIcon", tooltip: "You can use any unit (%, px, em, etc). px by default if without unit" },
              ] })
              .addSettingsInput({ visibleJs: "return getSettingValue(data?.columnType) === 'form';",
                inputType: "textField", propertyName: "minHeight", label: "Min Height", labelAlign: "right", icon: "heightIcon", tooltip: "You can use any unit (%, px, em, etc). px by default if without unit",
              }),
            )
            .stdCollapsiblePanel('Background', (f) => f.addSettingsInput({ inputType: "colorPicker", propertyName: "backgroundColor", label: "Background Color", showText: true, jsSetting: true }))
            .toJson(),
          ],
        },
        { key: "security", title: "Security", id: "security", components: [...fbf('security').addSettingsInput({ inputType: "permissions", propertyName: "permissions", label: "Permissions", jsSetting: true }).toJson()] },
        ],
      })
      .toJson(),
    formSettings: {
      isSettingsForm: true,
      layout: "vertical",
      colon: false,
      labelCol: {
        span: 8,
      },
      wrapperCol: {
        span: 16,
      },
    },
  };
};
