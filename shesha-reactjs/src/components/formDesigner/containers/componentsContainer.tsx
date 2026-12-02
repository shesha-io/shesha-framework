import { CSSProperties, FC, ReactNode } from 'react';
import * as React from 'react';
import { IConfigurableFormComponent } from '@/providers/form/models';
import { IComponentsContainerBaseProps } from '@/interfaces';
import { useComponentContainer } from '@/providers/form/nesting/containerContext';
import { ContainerDirection, ItemsAlign } from '../common/interfaces';

export interface IComponentsContainerProps extends IComponentsContainerBaseProps {
  className?: string | undefined;
  render?: ((components: React.JSX.Element[]) => ReactNode) | undefined;
  itemsLimit?: number | undefined;
  dynamicComponents?: IConfigurableFormComponent[] | undefined;
  wrapperStyle?: CSSProperties | undefined;
  style?: CSSProperties | undefined;
  emptyInsertThreshold?: number | undefined;
  showHintWhenEmpty?: boolean | undefined;
  direction?: ContainerDirection | undefined;
  /**
   * Direction the items are laid out in by the container's own styles, used by the designer to draw the drop line and
   * to sort. Defaults to `direction`. Unlike `direction`, it doesn't change the container's layout.
   */
  dropDirection?: ContainerDirection | undefined;
  /** Where the container puts its first item, which is where the designer draws the drop line in it while it is empty. Centre by default. */
  dropAlign?: ItemsAlign | undefined;
  noDefaultStyling?: boolean | undefined;
  additionalDomProperties?: Record<string, unknown> | undefined;
  name?: string | undefined;
}

const ComponentsContainer: FC<IComponentsContainerProps> = (props) => {
  const ContainerComponent = useComponentContainer();

  return (
    <ContainerComponent {...props} />
  );
};

export default ComponentsContainer;
