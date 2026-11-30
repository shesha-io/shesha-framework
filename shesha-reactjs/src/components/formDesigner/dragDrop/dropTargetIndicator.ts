import { designerClassNames } from '../styles/styles';
import { DROP_TARGET_FRAME_ATTR, DROP_TARGET_GAP_VAR, DROP_TARGET_INVALID_ATTR, DROP_TARGET_LABEL_ATTR, DROP_TARGET_LAYOUT_ATTR } from './models';
import { getDropDirection, getItemGap } from './dropDirection';
import { checkDomDrop, getDomRequirementViolations, IDomDropCheck, RequiredParentGetter } from './dropRequirements';
import { IDragChipFeedback, removeDragChip, setDragChipDropMarker, setDragChipFeedback } from './dragChip';

/** Height of the name drawn above the highlighted component. */
const LABEL_HEIGHT = 18;
/** Gap between the component and the highlight frame drawn around it. */
const FRAME_OFFSET = 3;
/** Used until the insertion line has been rendered and its colour can be read. */
const FALLBACK_COLOR = '#1677ff';
const FALLBACK_ERROR_COLOR = '#ff4d4f';
/** Small component glyph shown before the name, drawn with the current text colour. */
const LABEL_ICON = '<svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><rect x="1.5" y="1.5" width="9" height="9" rx="1.5"/><path d="M1.5 5h9"/></svg>';

interface IIndicatorElements {
  frame: HTMLDivElement;
  label: HTMLDivElement;
  labelText: HTMLSpanElement;
}

let elements: IIndicatorElements | null = null;
let draggedElement: HTMLElement | null = null;
/** Drop container the dragged item currently sits in. */
let currentContainer: HTMLElement | null = null;
/** Element the frame is drawn around: the whole component that owns the container, or the container itself. */
let currentTarget: HTMLElement | null = null;
/** Ancestors of the target that clip it (scrolling panes such as the designer canvas), resolved on first measure. */
let clipAncestors: HTMLElement[] | null = null;
let resizeObserver: ResizeObserver | null = null;
let frameRequest: number | null = null;
let colorResolved = false;
let requiredParentGetter: RequiredParentGetter | null = null;
/** Elements of the dragged item that were already in the wrong place when the drag started. */
let preexistingViolations: ReadonlySet<Element> = new Set();
let dropRefused = false;

const createElements = (): IIndicatorElements => {
  const frame = document.createElement('div');
  frame.setAttribute('data-sha-drop-target-indicator', '');
  Object.assign(frame.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    pointerEvents: 'none',
    zIndex: '10000',
    boxSizing: 'border-box',
    borderRadius: '4px',
    display: 'none',
    willChange: 'transform',
  });

  const label = document.createElement('div');
  Object.assign(label.style, {
    position: 'absolute',
    left: '0',
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    height: `${LABEL_HEIGHT}px`,
    padding: '0 4px',
    borderRadius: '3px',
    fontSize: '12px',
    lineHeight: `${LABEL_HEIGHT}px`,
    whiteSpace: 'nowrap',
    background: 'rgba(255, 255, 255, 0.92)',
  });
  label.innerHTML = LABEL_ICON;

  const labelText = document.createElement('span');
  label.appendChild(labelText);

  frame.appendChild(label);
  document.body.appendChild(frame);
  return { frame, label, labelText };
};

const setColor = (color: string): void => {
  if (!elements) return;
  elements.frame.style.border = `1.5px dashed ${color}`;
  elements.label.style.color = color;
};

/** The insertion line is styled with the theme's primary colour, so the frame borrows it from there. */
const resolveColor = (): void => {
  if (colorResolved || !draggedElement) return;
  const color = getComputedStyle(draggedElement, '::before').backgroundColor;
  if (color && color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') {
    setColor(color);
    colorResolved = true;
  }
};

const findClipAncestors = (element: HTMLElement): HTMLElement[] => {
  const result: HTMLElement[] = [];
  for (let node = element.parentElement; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
    const { overflow, overflowX, overflowY } = getComputedStyle(node);
    if ([overflow, overflowX, overflowY].some((value) => Boolean(value) && value !== 'visible')) result.push(node);
  }
  return result;
};

interface IBox { left: number; top: number; right: number; bottom: number }

/**
 * Area the target can be seen in: the viewport narrowed down by every scrolling ancestor. The frame is a fixed layer
 * on top of the page, so without this it would be drawn over whatever covers the hidden part of the target, such as
 * the properties panel next to the canvas.
 */
const getVisibleArea = (ancestors: HTMLElement[]): IBox => {
  const area: IBox = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
  ancestors.forEach((ancestor) => {
    const rect = ancestor.getBoundingClientRect();
    area.left = Math.max(area.left, rect.left);
    area.top = Math.max(area.top, rect.top);
    area.right = Math.min(area.right, rect.right);
    area.bottom = Math.min(area.bottom, rect.bottom);
  });
  return area;
};

/** Positions the frame over the current target. The only place that reads layout. */
const measure = (): void => {
  frameRequest = null;
  if (!elements || !currentTarget) return;

  resolveColor();
  clipAncestors ??= findClipAncestors(currentTarget);

  const rect = currentTarget.getBoundingClientRect();
  const wanted: IBox = {
    left: rect.left - FRAME_OFFSET,
    top: rect.top - FRAME_OFFSET,
    right: rect.right + FRAME_OFFSET,
    bottom: rect.bottom + FRAME_OFFSET,
  };
  const visible = getVisibleArea(clipAncestors);
  const box: IBox = {
    left: Math.max(wanted.left, visible.left),
    top: Math.max(wanted.top, visible.top),
    right: Math.min(wanted.right, visible.right),
    bottom: Math.min(wanted.bottom, visible.bottom),
  };

  const { frame, label } = elements;
  if (box.right <= box.left || box.bottom <= box.top) {
    frame.style.display = 'none';
    return;
  }

  // a clipped side carries on out of view, so it gets no border instead of a fake edge
  const side = (clipped: boolean): string => (clipped ? 'none' : 'dashed');
  Object.assign(frame.style, {
    display: 'block',
    transform: `translate(${box.left}px, ${box.top}px)`,
    width: `${box.right - box.left}px`,
    height: `${box.bottom - box.top}px`,
    // only the component running out of view counts, losing just the gap around it still gets a border
    borderLeftStyle: side(rect.left < visible.left),
    borderTopStyle: side(rect.top < visible.top),
    borderRightStyle: side(rect.right > visible.right),
    borderBottomStyle: side(rect.bottom > visible.bottom),
  });

  // the name sits above the frame, or just inside it when there is no visible room above
  label.style.top = box.top - LABEL_HEIGHT - 2 >= visible.top ? `-${LABEL_HEIGHT + 2}px` : '2px';
};

const scheduleMeasure = (): void => {
  if (frameRequest === null) frameRequest = requestAnimationFrame(measure);
};

/**
 * Dropping into a component's main area (e.g. a Panel's body) frames the whole component, header included. Dropping
 * into one of its parts (a Panel's header, one of several columns) frames only that part, so the two can be told apart.
 */
const getHighlightTarget = (container: HTMLElement): HTMLElement => {
  if (container.getAttribute(DROP_TARGET_FRAME_ATTR) !== 'component') return container;
  const owner = container.parentElement?.closest<HTMLElement>(`.${designerClassNames.shaComponent}`);
  return owner ?? container;
};

/**
 * What the drag chip says about a drop: why it can't be made, or every problem it would leave inside the dragged
 * component, once each, which the user is asked to confirm on dropping.
 */
const getChipFeedback = (check: IDomDropCheck | undefined): IDragChipFeedback | undefined => {
  if (!check) return undefined;
  if (check.error !== undefined) return { severity: 'error', messages: [check.error] };
  if (check.nestedErrors.length === 0) return undefined;

  const counts = new Map<string, number>();
  check.nestedErrors.forEach((message) => counts.set(message, (counts.get(message) ?? 0) + 1));
  const lines = [...counts].map(([message, count]) => `• ${message}${count > 1 ? ` (×${count})` : ''}`);
  return { severity: 'warning', messages: ['Dropping it here asks to confirm, as inside it:', ...lines] };
};

/**
 * Shows the not-allowed cursor while the drop is refused. Runs after the drop containers' own dragover handlers, as
 * SortableJS allows every drop in them.
 */
const showRefusedCursor = (event: DragEvent): void => {
  if (dropRefused && event.dataTransfer) event.dataTransfer.dropEffect = 'none';
};

const DROP_CONTAINER_SELECTOR = `[${DROP_TARGET_LABEL_ATTR}]`;
const cursorListenerTargets = new Set<HTMLElement>();

/**
 * SortableJS stops the dragover at the drop container (the Sortable's element) the pointer is over, so a handler
 * further up never sees it. `showRefusedCursor` is added to the drop containers around the pointer as it reaches them,
 * after SortableJS's own handler there. Runs while the event is still on its way down to them.
 */
const listenAfterDropContainers = (event: Event): void => {
  const target = event.target instanceof Element ? event.target : null;
  for (let node = target?.closest<HTMLElement>(DROP_CONTAINER_SELECTOR); node; node = node.parentElement?.closest<HTMLElement>(DROP_CONTAINER_SELECTOR)) {
    if (cursorListenerTargets.has(node)) continue;
    node.addEventListener('dragover', showRefusedCursor);
    cursorListenerTargets.add(node);
  }
};

/**
 * SortableJS moves the dragged element into the container it will be dropped into, so its parent is the drop target.
 * Runs on every dragover, so it only compares elements and attributes; styles are read only when the container changes.
 */
const trackContainer = (): void => {
  if (!elements || !draggedElement) return;

  const parent = draggedElement.parentElement;
  const container = parent?.hasAttribute(DROP_TARGET_LABEL_ATTR) === true ? parent : null;
  if (container === currentContainer) return;

  if (container) {
    // the insertion line runs across the container's layout, so it is vertical between the items of a row
    const direction = getDropDirection(container);
    container.setAttribute(DROP_TARGET_LAYOUT_ATTR, direction);
    container.style.setProperty(DROP_TARGET_GAP_VAR, `${getItemGap(container, direction)}px`);
  }

  if (currentTarget) resizeObserver?.unobserve(currentTarget);
  currentContainer?.removeAttribute(DROP_TARGET_INVALID_ATTR);
  currentContainer?.style.removeProperty(DROP_TARGET_GAP_VAR);
  currentContainer = container;
  currentTarget = container ? getHighlightTarget(container) : null;
  clipAncestors = null;

  if (!container || !currentTarget) {
    elements.frame.style.display = 'none';
    dropRefused = false;
    setDragChipFeedback(undefined);
    return;
  }

  const check = requiredParentGetter ? checkDomDrop(draggedElement, requiredParentGetter, preexistingViolations) : undefined;
  dropRefused = check?.error !== undefined;
  if (dropRefused) container.setAttribute(DROP_TARGET_INVALID_ATTR, '');
  // the line changes colour with the attribute, so the frame borrows it again once it is rendered
  colorResolved = false;
  setColor(dropRefused ? FALLBACK_ERROR_COLOR : FALLBACK_COLOR);
  setDragChipFeedback(getChipFeedback(check));
  elements.labelText.textContent = container.getAttribute(DROP_TARGET_LABEL_ATTR);
  resizeObserver?.observe(currentTarget);
  scheduleMeasure();
};

/**
 * Starts highlighting the drop target of `dragged` until `stopDropTargetIndicator` is called. With
 * `getRequiredParent`, a drop target that doesn't meet the dragged component's required parent (see
 * `IToolboxComponent.requiredParent`) is drawn in the error colour with the not-allowed cursor, and the reason is shown
 * on the drag chip. A drop target that only breaks components nested in the dragged one lists them on the chip, as
 * dropping there asks to confirm. A component that was already in the wrong place when the drag started doesn't count,
 * as the designer accepts moving it.
 */
export const startDropTargetIndicator = (dragged: HTMLElement, getRequiredParent?: RequiredParentGetter): void => {
  if (!elements?.frame.isConnected) elements = createElements();
  draggedElement = dragged;
  requiredParentGetter = getRequiredParent ?? null;
  // SortableJS hasn't moved the item yet, so this is where it came from. An item from the canvas that is already in the
  // wrong place (e.g. on a form saved before the requirement existed) may still be moved, so it isn't shown as invalid.
  // An item from the toolbox is new, so nothing about it existed before.
  const startsOnCanvas = dragged.parentElement?.hasAttribute(DROP_TARGET_LABEL_ATTR) === true;
  preexistingViolations = requiredParentGetter && startsOnCanvas
    ? new Set(getDomRequirementViolations(dragged, requiredParentGetter).keys())
    : new Set();
  dropRefused = false;
  currentContainer = null;
  currentTarget = null;
  clipAncestors = null;
  colorResolved = false;
  setColor(FALLBACK_COLOR);
  // the dragged item is drawn as the drop line, which the chip keeps clear of
  setDragChipDropMarker(dragged);

  resizeObserver ??= typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleMeasure);

  document.addEventListener('dragover', trackContainer, true);
  document.addEventListener('dragover', listenAfterDropContainers, true);
  // for the rest of the page, outside the drop containers
  window.addEventListener('dragover', showRefusedCursor);
  document.addEventListener('scroll', scheduleMeasure, true);
  window.addEventListener('resize', scheduleMeasure);
  trackContainer();
};

export const stopDropTargetIndicator = (): void => {
  document.removeEventListener('dragover', trackContainer, true);
  document.removeEventListener('dragover', listenAfterDropContainers, true);
  window.removeEventListener('dragover', showRefusedCursor);
  cursorListenerTargets.forEach((node) => node.removeEventListener('dragover', showRefusedCursor));
  cursorListenerTargets.clear();
  document.removeEventListener('scroll', scheduleMeasure, true);
  window.removeEventListener('resize', scheduleMeasure);
  resizeObserver?.disconnect();
  if (frameRequest !== null) cancelAnimationFrame(frameRequest);
  frameRequest = null;
  draggedElement = null;
  requiredParentGetter = null;
  preexistingViolations = new Set();
  dropRefused = false;
  removeDragChip();
  currentContainer?.removeAttribute(DROP_TARGET_INVALID_ATTR);
  currentContainer?.style.removeProperty(DROP_TARGET_GAP_VAR);
  currentContainer = null;
  currentTarget = null;
  if (elements) elements.frame.style.display = 'none';
};
