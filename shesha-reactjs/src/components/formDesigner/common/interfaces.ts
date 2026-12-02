import { StringSubtype } from "@/interfaces/utilityTypes";

export const CONTAINER_DIRECTIONS = ["horizontal", "vertical"] as const;
export type ContainerDirection = StringSubtype<typeof CONTAINER_DIRECTIONS>;

/** Where along its main axis a container puts a single item: left or top for `start`, right or bottom for `end`. */
export type ItemsAlign = 'start' | 'center' | 'end';


