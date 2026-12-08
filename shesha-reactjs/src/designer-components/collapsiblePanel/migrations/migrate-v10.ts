import { SettingsMigrationContext } from "@/interfaces";
import { nanoid } from "@/utils/uuid";
import { IConfigurableFormComponent } from "@/providers/form/models";
import { IContainerComponentProps } from "@/designer-components/container/interfaces";
import { createHeaderTitle } from "@/designer-components/headerTitle/utils";
import { addTitleHeader } from "@/designer-components/headerTitle/layout";
import { ICollapsiblePanelComponentProps } from "../interfaces";
import { defaultStyles as containerDefaultStyles } from "@/designer-components/container/data";
import { isNonEmptyArray } from "@/utils/array";
import { isDefined } from "@/utils/nullables";

/** Name of the panel's title in its header layout. */
export const PANEL_TITLE_NAME = "panelLabel";

export const migrateV9toV10 = (prev: ICollapsiblePanelComponentProps, context: SettingsMigrationContext): ICollapsiblePanelComponentProps => {
  const model = { ...prev };
  const hasCustomHeader = model.hasCustomHeader;
  const customHeader = model.customHeader;
  const label = model.label;
  const header = model.header;
  const textContent = typeof label === 'string' ? label : "";
  // Get default styles for extraArea container
  const defaultStyles = containerDefaultStyles({
    direction: "horizontal",
    flexWrap: "nowrap",
    display: "flex",
    alignItems: 'center',
    flexDirection: "row",
    gap: "8",
  } as IContainerComponentProps);

  const defaultHeaderStyles = containerDefaultStyles({
    ...defaultStyles,
    alignItems: 'center',
    justifyContent: 'space-between',
  } as IContainerComponentProps);

  // Skip if already migrated to the new structure
  const alreadyMigrated = header?.components?.some(
    (c) => c.type === "container" && c.componentName === "headerLayout",
  );

  if (alreadyMigrated === true) {
    const headerLayout = header?.components?.find(
      (c) => c.type === "container" && c.componentName === "headerLayout",
    );
    if (headerLayout && !(isDefined((headerLayout.desktop as { display?: string } | undefined)?.display))) {
      headerLayout.desktop = { ...defaultHeaderStyles, ...headerLayout.desktop };
      headerLayout.tablet = { ...defaultHeaderStyles, ...headerLayout.tablet };
      headerLayout.mobile = { ...defaultHeaderStyles, ...headerLayout.mobile };
    }
    delete model.customHeader;
    delete model.hasCustomHeader;
    return model;
  }

  // Case 1: hasCustomHeader=true -> preserve customHeader content as the header
  if ((hasCustomHeader ?? false) && customHeader) {
    // Remove previous header subtree from flat structure
    if (isDefined(header?.id)) {
      const removeSubtree = (rootId: string): void => {
        const childIds = context.flatStructure.componentRelations[rootId] ?? [];
        childIds.forEach((childId) => {
          removeSubtree(childId);
          delete context.flatStructure.allComponents[childId];
          delete context.flatStructure.componentRelations[childId];
        });
        delete context.flatStructure.allComponents[rootId];
        delete context.flatStructure.componentRelations[rootId];
      };
      removeSubtree(header.id);
    }

    model.header = customHeader;

    // Recursively register customHeader components in flat structure
    if (isNonEmptyArray(customHeader.components)) {
      const registerComponents = (components: IConfigurableFormComponent[], parentId: string): void => {
        context.flatStructure.componentRelations[parentId] = components.map((c) => c.id);
        components.forEach((component) => {
          context.flatStructure.allComponents[component.id] = {
            ...context.flatStructure.allComponents[component.id],
            ...component,
            parentId,
          };
          const nested = (component as IConfigurableFormComponent & { components?: IConfigurableFormComponent[] }).components;
          if (Array.isArray(nested) && nested.length > 0) {
            registerComponents(nested, component.id);
          } else {
            context.flatStructure.componentRelations[component.id] = [];
          }
        });
      };
      registerComponents(customHeader.components, customHeader.id);
    } else {
      context.flatStructure.componentRelations[customHeader.id] = [];
    }
  } else if (context.isNew === true) {
    model.header = addTitleHeader(context.flatStructure, header?.id ?? nanoid(), PANEL_TITLE_NAME, textContent);
  } else {
  // Case 2: hasCustomHeader=false/undefined -> wrap label + existing header components in a layout
    const existingComponents = header?.components ?? [];
    const headerId = header?.id ?? nanoid();
    const headerLayoutId = nanoid();
    const labelTextId = nanoid();
    const extraAreaId = nanoid();
    const clonedComponents = existingComponents.map((c) => ({ ...c, parentId: extraAreaId }));

    // A header title, not a Text: its font is the header's (Header Style over the theme's Header Defaults).
    const labelText = createHeaderTitle({ id: labelTextId, parentId: headerLayoutId, name: PANEL_TITLE_NAME, content: textContent });

    const extraArea = {
      id: extraAreaId,
      type: "container",
      propertyName: "extraArea",
      componentName: "extraArea",
      label: "Extra Area",
      labelAlign: "right",
      parentId: headerLayoutId,
      hidden: false,
      isDynamic: false,
      components: clonedComponents,
      desktop: { ...defaultStyles },
      tablet: { ...defaultStyles },
      mobile: { ...defaultStyles },
    } satisfies IContainerComponentProps;

    const headerLayout = {
      id: headerLayoutId,
      type: "container",
      propertyName: "headerLayout",
      componentName: "headerLayout",
      label: "Header Layout",
      labelAlign: "right",
      parentId: headerId,
      hidden: false,
      isDynamic: false,
      components: [labelText, extraArea],
      desktop: { ...defaultHeaderStyles },
      tablet: { ...defaultHeaderStyles },
      mobile: { ...defaultHeaderStyles },
      version: 8,
    } satisfies IContainerComponentProps;

    model.header = {
      id: headerId,
      components: [headerLayout],
    };

    // Update flat structure for new components
    context.flatStructure.allComponents[labelTextId] = labelText;
    context.flatStructure.allComponents[extraAreaId] = extraArea;
    context.flatStructure.allComponents[headerLayoutId] = headerLayout;
    context.flatStructure.componentRelations[headerId] = [headerLayoutId];
    context.flatStructure.componentRelations[headerLayoutId] = [labelTextId, extraAreaId];

    // Migrate existing header components into the extra area
    if (clonedComponents.length > 0) {
      context.flatStructure.componentRelations[extraAreaId] = clonedComponents.map((c) => c.id);
      clonedComponents.forEach((c) => {
        context.flatStructure.allComponents[c.id] = c;
      });
    } else {
      context.flatStructure.componentRelations[extraAreaId] = [];
    }

    context.flatStructure.componentRelations[labelTextId] = [];
  }

  delete model.customHeader;
  delete model.hasCustomHeader;
  return model;
};
