import { memo, FC } from 'react';
import { ComponentsContainerDesigner } from './componentsContainerDesigner';
import { IComponentsContainerProps } from './componentsContainer';
import { useIsDrawingForm } from '@/providers/form';
import { ComponentsContainerLive } from './componentsContainerLive';
import { ComponentsContainerDynamic } from './componentsContainerDynamic';

import { isDefined } from '@/utils/nullables';

const ComponentsContainerFormInner: FC<IComponentsContainerProps> = (props) => {
  const isDrawing = useIsDrawingForm();

  return isDefined(props.dynamicComponents) && props.dynamicComponents.length > 0
    ? <ComponentsContainerDynamic {...props} />
    : isDrawing
      ? <ComponentsContainerDesigner {...props} />
      : <ComponentsContainerLive {...props} />;
};

export const ComponentsContainerForm = memo(ComponentsContainerFormInner);
