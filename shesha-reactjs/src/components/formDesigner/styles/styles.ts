import { getFormDesignerBackgroundSvg } from '@/components/sidebarContainer/styles/svg/dropHint';
import { createStyles, sheshaStyles } from '@/styles';
import { LAYOUT_CONSTANTS } from '../../../shesha-constants';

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
  shaSortableGhostBarHorizontal: "sha-sortable-ghost-bar-horizontal",
  shaSortableGhostBarVertical: "sha-sortable-ghost-bar-vertical",
  dropAlignStart: "sha-drop-align-start",
  dropAlignEnd: "sha-drop-align-end",
};
const useStylesResponse = {
  styles: designerClassNames,
};
export const useStyles = (): typeof useStylesResponse => {
  return useStylesResponse;
};

/** Gap between an empty container's edge and the drop line drawn at its start or end. */
const DROP_LINE_INSET = 4;

/** Width of the rim around an empty container's drop hint, where the pointer drops next to the container instead. */
const DROP_HINT_RIM = 10;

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
    shaComponentsContainerInner,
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
    dropAlignStart,
    dropAlignEnd,
  } = useStyles().styles;

  /** The drop line (`ghostClass`) next to the drop hint of an empty container's list (with `listClass` too, when given). */
  const emptyListLine = (ghostClass: string, listClass?: string): string => {
    const list = `.${shaComponentsContainerInner}${listClass !== undefined ? `.${listClass}` : ''}`;
    return `${list} > .${shaDropHintContainer} + .${ghostClass}, ${list} > .${ghostClass}:has(+ .${shaDropHintContainer})`;
  };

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
                /*
                 * Only the hint of an empty container takes drops into it; its rim lets the pointer through to the
                 * container around, which drops before or after this one. Without the rim the spot between two empty
                 * containers is a few pixels wide and the line keeps switching between them. (The main canvas has no
                 * container around it, so it keeps taking drops everywhere.)
                 */
                .${shaComponentsContainer} .${shaComponentsContainerInner}:has(> .${shaDropHintContainer}) {
                    pointer-events: none;
                }
                .${shaDropHintContainer} {
                    pointer-events: auto;
                    box-sizing: border-box;
                    margin: ${DROP_HINT_RIM}px;
                    height: calc(100% - ${DROP_HINT_RIM * 2}px);
                    width: calc(100% - ${DROP_HINT_RIM * 2}px);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                .${shaDropHint} {
                    margin: 0;
                    text-align: center;
                    color: darkgray;
                    /* the rim replaces the hint's padding, so an empty container keeps its size */
                    padding: 0;
                    max-width: ${130 - DROP_HINT_RIM * 2}px;
                    height: ${55 - DROP_HINT_RIM * 2}px;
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

            /* Hide drop hint in main canvas when background SVG is showing (the list is inside the frame wrapper when named) */
            > .${shaComponentsContainer} > .${shaComponentsContainerInner} > .${shaDropHintContainer},
            > .${shaComponentsContainer} > div > .${shaComponentsContainerInner} > .${shaDropHintContainer} {
                display: none;
            }
        }

        /*
         * Inside a drop container the ghost sits where the dragged item will land and is drawn as an insertion line.
         * The ghost itself takes no space (the line is a pseudo-element), so it doesn't push the components around it.
         * The overrides beat the styles the dragged component brings along (its size, padding, selection border).
         */
        .${shaSortableGhostBarHorizontal}, .${shaSortableGhostBarVertical} {
          position: relative !important;
          display: block !important;
          flex: 0 0 0 !important;
          align-self: stretch !important;
          box-sizing: border-box !important;
          margin: 0 !important;
          padding: 0 !important;
          border: none !important;
          background: none !important;
          box-shadow: none !important;
          opacity: 1 !important;
          overflow: visible !important;
          /*
           * SortableJS slides the moved item from its old place with a transform. The line has nothing to slide, and while
           * it moves it pokes out of the container, so a scrollbar shows for a moment and a right-aligned row shifts under
           * the pointer, sending the line back where it came from on the next dragover.
           */
          transform: none !important;
          transition: none !important;

          > * {
            display: none !important;
          }

          &::before {
            content: '';
            position: absolute;
            border-radius: 2px;
            background-color: ${token.colorPrimary};
            pointer-events: none;
            z-index: 1000;
          }

          /* alone in an empty list (one without a drop hint) the line goes across its middle */
          &:only-child {
            width: auto !important;
            min-width: 0 !important;
            max-width: none !important;
            height: 100% !important;
            min-height: 40px !important;
            max-height: none !important;

            &::before {
              top: calc(50% - 1.5px);
              bottom: auto;
              left: 0;
              right: 0;
              width: auto;
              height: 3px;
            }
          }
        }

        /* items one above another: a horizontal line, centred on the gap and drawn inwards at the container's edges */
        .${shaSortableGhostBarHorizontal}:not(:only-child) {
          width: auto !important;
          min-width: 0 !important;
          max-width: none !important;
          height: 0 !important;
          min-height: 0 !important;
          max-height: 0 !important;

          &::before {
            left: 0;
            right: 0;
            top: -1.5px;
            height: 3px;
          }
          &:first-child::before {
            top: 0;
          }
          &:last-child::before {
            top: -3px;
          }
        }

        /* items side by side: a vertical line, centred on the gap and drawn inwards at the container's edges */
        .${shaSortableGhostBarVertical}:not(:only-child) {
          width: 0 !important;
          min-width: 0 !important;
          max-width: 0 !important;
          height: auto !important;
          min-height: 24px !important;
          max-height: none !important;

          &::before {
            top: 0;
            bottom: 0;
            left: -1.5px;
            width: 3px;
          }
          &:first-child::before {
            left: 0;
          }
          &:last-child::before {
            left: -3px;
          }
        }

        /*
         * In an empty container the line is next to its drop hint, before or after it. It is laid over the whole container
         * instead, where the container would put its first item (the middle unless it is a flex container), and the hint's
         * text hides meanwhile. The hint itself stays, as it is what takes the drop.
         */
        .${shaComponentsContainerInner}:has(> .${shaDropHintContainer}) {
          position: relative;
        }
        ${emptyListLine(shaSortableGhostBarHorizontal)}, ${emptyListLine(shaSortableGhostBarVertical)} {
          position: absolute !important;
          inset: 0;
          display: flex !important;
          justify-content: center;
          /* the container's padding, so the line sits where the first item would */
          padding: inherit !important;
          width: auto !important;
          min-width: 0 !important;
          max-width: none !important;
          height: auto !important;
          min-height: 0 !important;
          max-height: none !important;

          &::before {
            position: static;
            flex: 0 0 3px;
            align-self: stretch;
            width: auto;
            height: auto;
          }
        }
        /* kept off the container's edges, where the frame's border would hide it; the margin is even, so a centred line stays put */
        ${emptyListLine(shaSortableGhostBarHorizontal)} {
          flex-direction: column;

          &::before {
            margin: ${DROP_LINE_INSET}px 0;
          }
        }
        ${emptyListLine(shaSortableGhostBarVertical)} {
          &::before {
            margin: 0 ${DROP_LINE_INSET}px;
          }
        }
        ${emptyListLine(shaSortableGhostBarHorizontal, dropAlignStart)}, ${emptyListLine(shaSortableGhostBarVertical, dropAlignStart)} {
          justify-content: flex-start;
        }
        ${emptyListLine(shaSortableGhostBarHorizontal, dropAlignEnd)}, ${emptyListLine(shaSortableGhostBarVertical, dropAlignEnd)} {
          justify-content: flex-end;
        }
        .${shaDropHintContainer}:has(+ .${shaSortableGhostBarHorizontal}, + .${shaSortableGhostBarVertical}),
        .${shaSortableGhostBarHorizontal} + .${shaDropHintContainer},
        .${shaSortableGhostBarVertical} + .${shaDropHintContainer} {
          .${shaDropHint} {
            visibility: hidden;
          }
        }

        .${shaComponentGhost} {
            border: 1px dashed ${token.colorPrimary};
            border-radius: 2px;
            opacity: 0.7;    
            min-height: 48px;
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
