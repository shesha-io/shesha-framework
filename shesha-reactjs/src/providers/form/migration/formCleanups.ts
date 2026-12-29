import { IFlatComponentsStructure } from "@/providers";
import { migrateDataContext } from "./migrateDataTableContext";

export const formCleanups = (flatStructure: IFlatComponentsStructure): IFlatComponentsStructure => {
  return migrateDataContext(flatStructure);
};

