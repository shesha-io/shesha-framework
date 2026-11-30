import { forwardRef, HTMLAttributes, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import Sortable from 'sortablejs';
import { useCanvasStateOrUndefined } from '@/providers/canvas';
import { createNamedContext } from '@/utils/react';
import { ContainerDirection } from '../common/interfaces';
import { DROP_TARGET_DIRECTION_ATTR, DROP_TARGET_FRAME_ATTR, DROP_TARGET_LABEL_ATTR } from './models';
import { DropTargetFrame, getDropTargetInfo, IDropTargetOwner, ROOT_DROP_TARGET_LABEL } from './dropTargetInfo';

/**
 * The designer component whose containers are rendered below, e.g. a Panel. Set by every designer component wrapper
 * so a container can tell the user which component, and which part of it, they are dropping into.
 */
const DropTargetOwnerContext = createNamedContext<IDropTargetOwner | undefined>(undefined, 'DropTargetOwnerContext');

export const DropTargetOwnerProvider = DropTargetOwnerContext.Provider;

interface IDropContainerElementState {
  label: string;
  frame: DropTargetFrame;
  direction: ContainerDirection;
  /** SortableJS's `emptyInsertThreshold`, scaled to the canvas zoom. */
  emptyInsertThreshold?: number | undefined;
}

const DropContainerElementContext = createNamedContext<IDropContainerElementState>({ label: ROOT_DROP_TARGET_LABEL, frame: 'container', direction: 'vertical' }, 'DropContainerElementContext');

export const DropContainerElementProvider = DropContainerElementContext.Provider;

/**
 * Drop target details of a container, for `DropContainerElementProvider`. SortableJS measures `emptyInsertThreshold` on
 * screen, where the canvas zoom shrinks the gaps between containers but not the threshold, so it is scaled with them.
 */
export const useDropContainerElementState = (containerId: string, direction: ContainerDirection, emptyInsertThreshold?: number): IDropContainerElementState => {
  const owner = useContext(DropTargetOwnerContext);
  const zoom = useCanvasStateOrUndefined()?.zoom ?? 100;
  const scaledThreshold = emptyInsertThreshold === undefined || emptyInsertThreshold <= 0
    ? emptyInsertThreshold
    : Math.max(1, Math.round((emptyInsertThreshold * zoom) / 100));
  return useMemo(
    () => ({ ...getDropTargetInfo(owner, containerId), direction, emptyInsertThreshold: scaledThreshold }),
    [owner, containerId, direction, scaledThreshold],
  );
};

/**
 * Element rendered by `ReactSortable` for a designer drop container. react-sortablejs only passes `className`, `style`
 * and `id` to its element, so the drop target details are read from context.
 */
export const DropContainerElement = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>((props, ref) => {
  const { label, frame, direction, emptyInsertThreshold } = useContext(DropContainerElementContext);
  const elementRef = useRef<HTMLDivElement | null>(null);
  const setRef = useCallback((element: HTMLDivElement | null) => {
    elementRef.current = element;
    if (typeof ref === 'function') ref(element);
    else if (ref) ref.current = element;
  }, [ref]);

  // react-sortablejs passes its options to SortableJS only when it creates it, so a later zoom is applied here
  useEffect(() => {
    if (elementRef.current && emptyInsertThreshold !== undefined)
      Sortable.get(elementRef.current)?.option('emptyInsertThreshold', emptyInsertThreshold);
  }, [emptyInsertThreshold]);

  return <div ref={setRef} {...props} {...{ [DROP_TARGET_LABEL_ATTR]: label, [DROP_TARGET_FRAME_ATTR]: frame, [DROP_TARGET_DIRECTION_ATTR]: direction }} />;
});

DropContainerElement.displayName = 'DropContainerElement';
