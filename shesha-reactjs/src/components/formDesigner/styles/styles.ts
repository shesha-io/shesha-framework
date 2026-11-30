import { getFormDesignerBackgroundSvg } from '@/components/sidebarContainer/styles/svg/dropHint';
import { createStyles, sheshaStyles } from '@/styles';
import { LAYOUT_CONSTANTS } from '../../../shesha-constants';
import { DROP_TARGET_LABEL_ATTR, DROP_TARGET_LAYOUT_ATTR } from '../dragDrop/models';

export const designerClassNames = {
  componentDragHandle: "sha-component-drag-handle",
  designerWorkArea: "sha-designer-work-area",
  hasConfigErrors: "has-config-errors",
  mainArea: "sha-designer-main-area",
  previewBorderTop10: "preview-form-border-top-10",
  shaComponent: "sha-component",
  shaComponentGhost: "sha-component-ghost",
  shaComponentIndicator: "sha-component-indicator",
  shaComponentIndicatorIcon: "sha-component-indicator-icon",
  shaComponentSearch: "sha-component-search",
  shaComponentTitle: "sha-component-title",
  shaComponentValidationIcon: "sha-component-validation-icon",
  shaComponentsContainer: "sha-components-container",
  shaComponentsContainerInner: "sha-components-container-inner",
  shaDatasourceTree: "sha-datasource-tree",
  shaDesignerCanvasConfig: "sha-designer-canvas-config",
  shaDesignerHeader: "sha-designer-header",
  shaDesignerHeaderRight: "sha-designer-header-right",
  shaDesignerToolbar: "sha-designer-toolbar",
  shaToolboxComponents: "sha-toolbox-components",
  shaToolboxComponentsList: "sha-toolbox-components-list",
  shaDesignerToolbarLeft: "sha-designer-toolbar-left",
  shaDesignerToolbarRight: "sha-designer-toolbar-right",
  shaDesignerToolbarCenter: "sha-designer-toolbar-center",
  shaDesignerToolbox: "sha-designer-toolbox",
  shaDesignerWarning: "sha-designer-warning",
  shaDragging: "sha-dragging",
  shaDropHintContainer: "sha-drop-hint-container",
  shaDropHint: "sha-drop-hint",
  shaForm: "sha-form",
  shaHelpIcon: "sha-help-icon",
  shaToolboxComponent: "sha-toolbox-component",
  shaToolboxPanelComponents: "sha-toolbox-panel-components",
  shaToolboxPanel: "sha-toolbox-panel",
  shaToolboxPanelItems: "sha-toolbox-panel-items",
  sidebarContainerMainAreaBody: "sidebar-container-main-area-body",
  siteTreeSearchValue: "site-tree-search-value",
  formName: "form-name",
  formTitle: "form-title",
  formNameParent: "form-name-parent",
  toolbarWrapper: "form-toolbar-wrapper",
  unregisteredComponentContainer: "unregistered-component-container",
  unregisteredComponentMessage: "unregistered-component-message",
  selectedComponent: "selected",
  shaSortableGhostBarHorizontal: "sha-sortable-ghost-bar-horisontal",
  shaSortableGhostBarVertical: "sha-sortable-ghost-bar-vertical",
};
const useStylesResponse = {
  styles: designerClassNames,
};
export const useStyles = (): typeof useStylesResponse => {
  return useStylesResponse;
};

export const useMainStyles = createStyles(({ css, cx, token, prefixCls, iconPrefixCls }) => {
  const { SIDEBAR_BTN_HEIGHT, TOOLBAR_HEIGHT, HEADER_HEIGHT } = LAYOUT_CONSTANTS;

  const {
    shaHelpIcon,
    shaDragging,
    componentDragHandle,
    sidebarContainerMainAreaBody,
    shaDesignerToolbar,
    shaToolboxComponents,
    shaToolboxComponentsList,
    shaDesignerToolbarLeft,
    shaDesignerToolbarRight,
    shaDesignerToolbarCenter,
    shaDesignerCanvasConfig,
    shaDesignerToolbox,
    shaDesignerHeader,
    shaComponentGhost,
    shaComponent,
    shaToolboxComponent,
    shaToolboxPanelComponents,
    shaComponentTitle,
    shaComponentSearch,
    shaToolboxPanel,
    shaToolboxPanelItems,
    shaDatasourceTree,
    shaComponentIndicator,
    shaComponentIndicatorIcon,
    shaComponentsContainer,
    shaDropHintContainer,
    shaDropHint,
    designerWorkArea,
    siteTreeSearchValue,
    shaDesignerWarning,
    hasConfigErrors,
    shaComponentValidationIcon,
    shaDesignerHeaderRight,
    shaForm,
    formName,
    formTitle,
    formNameParent,
    unregisteredComponentContainer,
    unregisteredComponentMessage,
    shaSortableGhostBarHorizontal,
    shaSortableGhostBarVertical,
  } = useStyles().styles;

  const quickEditModal = cx("sha-designer-modal", css`
        .${prefixCls}-modal {
            overflow-y: hidden;
        }
        .${prefixCls}-modal-content {
            padding: 0;
            margin-top: -84px;
            overflow-y: hidden;
            height: calc(100vh - 40px);
            scrollbar-width: none;
            
            .${prefixCls}-modal-close {
                margin-top: 4px;
            }

            .${prefixCls}-modal-header {
                padding: 8px 12px;
                margin: 0;
                border-bottom: ${sheshaStyles.border};
            }
            .${shaDesignerToolbar} {
                .${shaDesignerToolbarRight} {
                    margin-right: 35px;
                }
            }
        }
    `);

  const formDesignerClassName = "sha-form-designer";
  const designerPage = "sha-designer-page";

  const formDesigner = cx(formDesignerClassName, css`
        height: 100%;
        .${designerClassNames.mainArea}{
            height: 100%;
            border-top: none;
        }
        .${shaHelpIcon} {
            cursor: help;
            font-size: 14px;
            color: #aaa;
        }
        &.${shaDragging} {
            .${shaForm} {
                .${componentDragHandle} {
                    visibility: hidden;
                }
            }
        }
        .${componentDragHandle} {
            top: 0px;
            left: 0px;
        }
        .${sidebarContainerMainAreaBody} {
            .content-heading {
                .${shaDesignerHeader} {
                  background: ${token.colorBgContainer};
                  margin: unset;
                  border-top: 1px solid ${token.colorBorderSecondary};
                  padding: ${sheshaStyles.paddingMD}px;
                }
            }
        }
        .${shaToolboxComponents}{
            height: 100%;
            overflow-y: auto; 
            overflow-x: hidden; 
            margin-bottom: 1rem;
            ${sheshaStyles.thinScrollbars}
            .${shaToolboxComponentsList} {
                flex-grow: 1;
                overflow: auto;
                ${sheshaStyles.thinScrollbars}
            }
        }
        .${shaDesignerToolbar} {
            background: ${token.colorBgContainer};
            padding: 8px 12px 0px 12px;
            display: flex;
            align-items: center;
            justify-content: space-between;

            .${formName} {
                margin-left: -95px;
                margin-top: 13px;
                overflow: visible;
                display: flex;
                flex-direction: row;
                cursor: pointer;
                user-select: none;
                transition: 0.2s;
            }
            .${formTitle} {
                margin: 0;
                text-overflow: ellipsis;
                overflow: hidden;
                white-space: nowrap;
                font-weight: 600;
                margin-left: 100px;
                max-width: 150px;
            }

            .${formNameParent} {
                display: flex;
                align-items: center;
                justify-content: flex-start;
            }

            .${shaDesignerToolbarLeft} {
                float: left;
        
                .${prefixCls}-btn {
                margin-right: 2px;
                }
            }
        
            .${shaDesignerToolbarRight} {
                float: right;
                .${prefixCls}-btn {
                    margin-left: 2px;
                    border-radius: 4px;
                }
            }

            .${shaDesignerToolbarCenter} {
                width: 180px;
                display: flex;
                flex-direction: column;
                align-items: center;
            }
            .${shaDesignerCanvasConfig} {
                display: flex;
                justify-content: space-between;
                gap: 1.5rem;
                margin: 0;
                padding-left:5%;
                .radio-group {
                    display: flex;
                    flex-direction: row;
                    justify-content: center;
                    .radio-button {
                        display: flex;
                        justify-content: center;
                        align-items: center;
                        width: 25%;
                    }
                }
        
            }
        }
        .${shaDesignerToolbox} {
            margin-bottom: 3rem;
            .${shaDatasourceTree} {
                .${prefixCls}-tree-switcher-noop {
                    display: none;
                }

                .ant-tree-list {
                  padding: 0;
                }

                .${shaToolboxComponent} {
                    margin: 0;
                    display: flex;
                    white-space: normal;
                    max-width: 100%;
                    overflow: auto;
                    .${shaComponentTitle} {
                        margin-right: 10px;
                    }
                }
        
                .${siteTreeSearchValue} {
                    background-color: ${token.colorWarningBg};
                    color: ${token.colorWarningText};
                }
            }
            
            .ant-tabs-tab, .ant-tabs-nav-operations {
                height: 30px;
            }
        
            .${prefixCls}-collapse-item {
                .${prefixCls}-collapse-header {
                    padding: 4px 8px;
        
                    &:hover {
                        color: ${token.colorPrimary};
                        background-color: ${token.colorPrimaryBgHover};
                    }
                }
            }
        
            .${shaComponentSearch} {
                margin-bottom: 4px;
            }
        
            .${shaToolboxPanel} {
                .${prefixCls}-collapse-header-text {
                    white-space: nowrap;
                    overflow: hidden;
                    width: 300px;
                    text-overflow: ellipsis;
                }
        
                &.active {
                    background-color: ${token.colorPrimaryBg}80;
                }
                .${shaToolboxPanelItems} {
                    margin:-1rem -0.8rem;
                }
            }
        
            .${shaToolboxComponent} {
                display: flex;
                user-select: none;
                padding: 2px;
                align-items: flex-start;
                align-content: flex-start;
                line-height: 1.5;
                border-radius: 3px;
                background: ${token.colorBgContainer};
                color: ${token.colorText};
                margin: 4px 0;
                border: 1px solid ${token.colorBorder};
        
                .${iconPrefixCls} {
                    margin: 5px 10px 5px 10px;
                }
        
                &:hover {
                    border-radius: 5px;
                    color: ${token.colorPrimary};
                    background-color: ${token.colorPrimaryBgHover};
                    cursor: grab;
                }
            }
        }
        .${shaDesignerHeader} {
            display: flex;
            justify-content: space-between;
        
            .${shaDesignerHeaderRight} {
                .ant-btn-link {
                    &:hover {
                        border-radius: 5px;
                        color: ${token.colorPrimary};
                        background-color: ${token.colorPrimaryBgHover};
                    }
                }
            }
        }

        .${designerWorkArea}{
            height: calc(100vh - ${HEADER_HEIGHT} - ${TOOLBAR_HEIGHT} - ${SIDEBAR_BTN_HEIGHT});
            .${shaComponentsContainer} {

                .${shaDropHintContainer} {
                    height: 100%;
                    width: 100%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                .${shaDropHint} {
                    margin: 0;
                    text-align: center;
                    color: darkgray;
                    padding: 10px;
                    max-width: 130px;
                    height: 55px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
            }

            > div {
             height: 100%;
                > div:not(.sha-drop-hint):not(.sha-drop-hint-container) {
                    height: 100%;
                }

                > .sha-components-container-inner:not(:has(.sha-component)) {
                    background: url("${getFormDesignerBackgroundSvg()}");
                    background-size: 25vw;
                    background-repeat: no-repeat;
                    background-position: 50% 50%;
                }
            }

            /* Hide drop hint in main canvas when background SVG is showing */
            > .${shaComponentsContainer} > .${shaDropHintContainer} {
                display: none;
            }

            /*
             * The canvas clips its overflow, so a top-level component flush with its left edge loses the left side of
             * its selection/hover border (at fractional canvas zoom the 1px border falls on the clip edge and is
             * snapped away). A small inset keeps that border inside the visible area.
             */
            > .${shaComponentsContainer} > .sha-components-container-inner {
                padding-inline: 2px;
            }
        }

        .${shaSortableGhostBarHorizontal} {
          visibility: hidden;
          position: relative;
          padding: 0 !important;
          margin: 0 !important;
          border: none !important;
          background: transparent !important;
          height: 0px !important;
          min-height: 0px !important;
          max-height: 0px !important;
          top: -1px;
        }

        .${shaSortableGhostBarHorizontal}::before {
          content: '';
          position: absolute;
          top: -2px;
          left: 0;
          right: 0;
          //top: 50%;
          //transform: translateY(-50%);
          height: 3px;
          background-color: ${token.colorPrimary};
          border-radius: 2px;
          visibility: visible;
          pointer-events: none;
          z-index: 10001;
        }
        .${shaSortableGhostBarHorizontal}:first-child::before {
          top: 0px;
        }
        .${shaSortableGhostBarHorizontal}:last-child::before {
          top: -5px;
        }

        .${shaSortableGhostBarVertical} {
          visibility: hidden;
          position: relative;
          padding: 0 !important;
          margin: 0 !important;
          border: none !important;
          background: transparent !important;
          width: 0px !important;
          min-width: 0px !important;
          max-width: 0px !important;
        }

        .${shaSortableGhostBarVertical}::before {
          content: '';
          position: absolute;
          top: 0;
          bottom: 0;
          //left: 50%;
          //transform: translateX(-50%);
          width: 3px;
          background-color: ${token.colorPrimary};
          border-radius: 2px;
          visibility: visible;
          pointer-events: none;
          z-index: 10001;
        }

        .${shaComponentGhost} {
            border: 1px dashed ${token.colorPrimary};
            border-radius: 2px;
            opacity: 0.7;    
            min-height: 48px;
        }
        /**
         * Inside a drop container the ghost sits exactly where the dragged item will land, so it is drawn as an
         * insertion line. The ghost itself takes no space (the line is a pseudo-element), so moving it never shifts
         * the components around it and SortableJS has nothing to re-evaluate. The overrides beat styles the dragged
         * component brings along (its own size, padding, selection border).
         */
        [${DROP_TARGET_LABEL_ATTR}] > .${shaComponentGhost} {
            position: relative !important;
            display: block !important;
            flex: 0 0 0 !important;
            align-self: stretch !important;
            box-sizing: border-box !important;
            width: auto !important;
            min-width: 0 !important;
            max-width: none !important;
            height: 0 !important;
            min-height: 0 !important;
            max-height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            background: none !important;
            box-shadow: none !important;
            opacity: 1 !important;
            overflow: visible !important;

            > * {
                display: none !important;
            }

            &::before {
                content: '';
                position: absolute;
                left: 0;
                right: 0;
                top: -1px;
                height: 3px;
                border-radius: 2px;
                background: ${token.colorPrimary};
                pointer-events: none;
                z-index: 10;
            }

            /* at the edges of a container the line is drawn inwards, so a scrolling container cannot clip it */
            &:first-child::before {
                top: 0;
            }
            &:last-child::before {
                top: -3px;
            }
            /*
             * alone in an empty container the line takes the place of the drop hint (hidden below), so the
             * container keeps its size under the pointer instead of collapsing to nothing
             */
            &:only-child {
                height: 40px !important;
                min-height: 40px !important;
                max-height: 40px !important;

                &::before {
                    top: calc(50% - 1.5px);
                }
            }
        }
        /*
         * An empty container's drop list has no height and sits below its drop hint, so the pointer is over the hint
         * rather than the list. While empty, the list covers the hint, so dropping anywhere on the hint works.
         */
        .${shaComponentsContainer}:has(> .${shaDropHintContainer} + [${DROP_TARGET_LABEL_ATTR}]:empty) {
            position: relative;
        }
        .${shaDropHintContainer} + [${DROP_TARGET_LABEL_ATTR}]:empty {
            position: absolute !important;
            inset: 0;
            z-index: 1;
        }
        .${shaDropHintContainer}:has(+ [${DROP_TARGET_LABEL_ATTR}] > .${shaComponentGhost}) {
            display: none !important;
        }
        [${DROP_TARGET_LAYOUT_ATTR}="horizontal"] > .${shaComponentGhost} {
            width: 0 !important;
            height: auto !important;
            min-height: 24px !important;
            max-height: none !important;

            &::before {
                top: 0;
                bottom: 0;
                left: -1px;
                right: auto;
                width: 3px;
                height: auto;
            }
            &:first-child::before,
            &:last-child::before,
            &:only-child::before {
                top: 0;
            }
            &:first-child::before {
                left: 0;
            }
            &:last-child::before {
                left: -3px;
            }
            &:only-child {
                width: 3px !important;
                min-width: 3px !important;
                max-width: 3px !important;
                height: auto !important;
                max-height: none !important;

                &::before {
                    left: 0;
                }
            }
        }
        .${shaToolboxPanelComponents}{
            margin: -1rem -0.8rem;
        }
        .${unregisteredComponentContainer} {
            min-height: 40px;
            position: relative;
            padding: 8px;
            border: 1px dashed #ccc;

            .${unregisteredComponentMessage} {
                color: #999;
                font-size: 12px;
            }
        }
        .${shaComponent} {

            .${prefixCls}-alert.${shaDesignerWarning} {
              margin-bottom: 0;
            }

            &.${designerClassNames.selectedComponent} {
              border: ${token.colorPrimary} 1px solid;
              border-radius: 4px;
              background-color: ${token.colorPrimaryBg}80;
            }

            &.${hasConfigErrors} {
              background-color: ${token.colorErrorBg};
              &:not(.${designerClassNames.selectedComponent}){
                border: ${token.colorErrorBg} 1px solid;
                border-radius: 4px;
              }             

              .${shaComponentIndicator} {
                display: none;
              }
            }

            .${shaComponentValidationIcon} {
              display: flex;
              align-items: center;
              justify-content: center;
              position: absolute;
              right: 6px;
              top: 28px;
              z-index: 1000;
              width: 24px;
              height: 24px;
              background-color: ${token.colorBgContainer};
              border-radius: 50%;
              box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
              transition: all 0.2s ease;

              &:hover {
                transform: scale(1.1);
                box-shadow: 0 3px 8px rgba(0, 0, 0, 0.15);
              }
            }
        
            /**
             * Visibility / permission / interaction-mode indicators are secondary information: they sit in the
             * wrapper's top-right corner (clear of a button's own label, which they used to overlap) and only
             * fade in while the component is hovered or selected. Misconfiguration icons are rendered
             * separately (ErrorIconPopover) and stay visible at all times.
             *
             * The z-index stays below the tooltip layer so an icon can no longer punch through the tooltip that
             * describes it.
             */
            .${shaComponentIndicator} {
              display: flex;
              align-items: center;
              gap: ${sheshaStyles.paddingSM}px;
              color: darkgray;
              position: absolute;
              top: 2px;
              right: 6px;
              height: auto;
              z-index: 5;
              opacity: 0;
              pointer-events: none;
              transition: opacity 0.15s ease;

              .${shaComponentIndicatorIcon} {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                line-height: 1;
                pointer-events: auto;
              }

              .anticon {
                display: block;
                line-height: 1;
              }
            }

            &:hover > .${shaComponentIndicator},
            &.${designerClassNames.selectedComponent} > .${shaComponentIndicator} {
              opacity: 1;
            }
          }
    `);

  return {
    designerPage,
    formDesigner,
    quickEditModal,
    hasConfigErrors: designerClassNames.hasConfigErrors,
    selectedComponent: designerClassNames.selectedComponent,
  };
});
