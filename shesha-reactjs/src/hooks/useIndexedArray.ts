import { isDefined } from "@/utils";
import { Key, useMemo } from "react";

type ValueWithKey<TValue = unknown> = TValue & { key: Key };
export const useIndexedArray = <TValue = unknown>(items: Array<TValue> | null | undefined): Array<ValueWithKey<TValue>> | undefined => {
  return useMemo<Array<ValueWithKey<TValue>> | undefined>(
    () => isDefined(items) ? items.map((item, index) => ({ key: index, ...item })) : undefined,
    [items],
  );
};
