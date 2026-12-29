import { Context, createContext } from "react";


import { undefinedIfEmpty } from '@/utils/nullables';

/**
 * Creates a named context with the given default value and display name.
 *
 * @param {T} defaultValue - The default value for the context.
 * @param {string} displayName - The display name for the context.
 * @return {Context<T>} The created context.
 */
export const createNamedContext = <T>(defaultValue: T, displayName: string): Context<T> => {
  const context = createContext<T>(defaultValue);
  context.displayName = displayName;
  return context;
};

const getDisplayName = <TProps = unknown>(WrappedComponent: React.FC<TProps>): string => {
  return undefinedIfEmpty(WrappedComponent.displayName) ?? (WrappedComponent.name || ('Component'));
};

export const wrapDisplayName = <TProps = unknown, T extends React.FC<TProps> = React.FC<TProps>>(WrappedComponent: T, hocName: string): T => {
  WrappedComponent.displayName = `${hocName}(${getDisplayName(WrappedComponent)})`;
  return WrappedComponent;
};
