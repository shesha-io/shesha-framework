import { evaluateDynamicFilters } from "@/utils/datatable";
import { IAnyObject } from "@/interfaces";
import { ICalendarEvent, ICalendarLayersProps } from "@/providers/layersProvider/models";
import { UseEvaluatedFilterArgs } from "@/providers/dataTable/filters/evaluateFilter";
import { IStoredFilter } from "@/providers/dataTable/interfaces";
import { NestedPropertyMetadatAccessor } from "@/providers/metadataDispatcher/contexts";
import { ILayerWithMetadata } from "./interfaces";
import { getEntityTypeIdentifierQueryParams, isEntityTypeIdEmpty } from "@/providers/metadataDispatcher/entities/utils";
import { IMatchData } from "@/providers/form/utils";
import { isDefined, isNotNullOrWhiteSpace, isNullOrWhiteSpace } from '@/utils/nullables';
import { getDatePropertyOrUndefined } from "@/utils/object";
import { getIdOrUndefined } from "@/utils/entity";
import { buildUrl } from "@/utils";

const getLayerEventItems = (
  item: ICalendarLayersProps,
  layerDataItem: IAnyObject[] | IAnyObject,
): ICalendarLayersProps => {
  let events: ICalendarEvent[] = [];
  const { startTime, endTime, title, icon, iconColor, showIcon, color, onDblClick, onSelect } = item;

  if (!isNullOrWhiteSpace(startTime) && !isNullOrWhiteSpace(endTime)) {
    const tryAddEvent = (item: IAnyObject): void => {
      const startDate = getDatePropertyOrUndefined(item, startTime);
      const endDate = getDatePropertyOrUndefined(item, endTime);
      if (!isDefined(startDate) || !isDefined(endDate))
        return;
      if (isNaN(startDate.getTime()) || isNaN(endDate.getTime()))
        return;
      const id = getIdOrUndefined(item);
      if (!isDefined(id))
        return;

      const entityTitle = typeof item['title'] === "string" ? item['title'] : "";

      const event: ICalendarEvent = {
        ...item,
        id: id,
        start: startDate,
        end: endDate,
        icon,
        showIcon,
        color,
        iconColor: isNullOrWhiteSpace(iconColor) ? '#000000' : iconColor,
        title: entityTitle,
        titleTemplate: title,
        onDblClick,
        onSelect,
      };
      events.push(event);
    };

    if (Array.isArray(layerDataItem)) {
      layerDataItem.forEach((item) => {
        tryAddEvent(item);
      });
    } else {
      tryAddEvent(layerDataItem);
    }
  }
  return { ...item, events };
};

export const getLayerEventsData = (layers: ICalendarLayersProps[], layerData: Array<IAnyObject[] | null>): ICalendarLayersProps[] =>
  layers.map((item, index): ICalendarLayersProps => {
    const layerDataItem = layerData[index] ?? ([]);

    return getLayerEventItems(item, layerDataItem);
  });

export const getLayerOptions = (layers: ICalendarLayersProps[] | undefined): Array<{ label: string; value: string; disabled: boolean }> =>
  (layers ?? [])
    .filter((item) => item.visible === true)
    .map((i) => ({
      label: i.label,
      value: i.id,
      disabled: !(i.allowChangeVisibility === true),
    }));

const getQueryProperties = ({ startTime, endTime, propertyList, title }: ICalendarLayersProps): string => {
  const properties = new Set<string>(['id']);
  if (isNotNullOrWhiteSpace(startTime?.trim())) {
    properties.add(startTime);
  }
  if (isNotNullOrWhiteSpace(endTime?.trim())) {
    properties.add(endTime);
  }
  if (isDefined(propertyList)) {
    propertyList.forEach((property) => {
      if (!isNullOrWhiteSpace(property)) {
        properties.add(property);
      }
    });
  }
  // Add 'title' property if it's used in the template
  if (isNotNullOrWhiteSpace(title) && typeof title === 'string' && title.includes('{{title}}')) {
    properties.add('title');
  }
  return Array.from(properties).join(' ');
};

export const isLayerFetchable = (layer: ICalendarLayersProps): boolean =>
  layer.dataSource === 'custom'
    ? !isNullOrWhiteSpace(layer.customUrl)
    : !isEntityTypeIdEmpty(layer.entityType);

// Checks whether an evaluated custom URL still contains unresolved or empty parameters.
// This happens on calendar initialisation when form data is not yet available,
// causing mustache templates like {{data.taskId}} to evaluate to an empty/whitespace
// string, or, when a tag can't be resolved at all, to survive as literal {{...}} text.
// Firing the request with empty parameters (e.g. ?id=) causes a backend validation error.
export const hasEmptyUrlParameters = (url: string): boolean => {
  if (isNullOrWhiteSpace(url)) return true;

  const hasUnresolvedTag = (value: string): boolean => /{{.*?}}/.test(value);

  if (hasUnresolvedTag(url)) return true;

  try {
    const urlObj = new URL(url, 'http://placeholder');
    for (const [, value] of urlObj.searchParams.entries()) {
      // URLSearchParams decodes percent-encoded values (e.g. %7B%7B...%7D%7D),
      // so an unresolved tag can only surface here after decoding.
      if (isNullOrWhiteSpace(value) || hasUnresolvedTag(value)) return true;
    }
  } catch {
    // Fallback for URLs that cannot be parsed — check for empty query values with regex
    if (/[?&][^=]+=(?:&|$)/.test(url)) return true;
  }
  return false;
};

export const getCalendarDataUrl = (param: ICalendarLayersProps, filter: string): string => {
  const { customUrl, dataSource, entityType, overfetch } = param;

  if (dataSource === 'custom') {
    if (isNullOrWhiteSpace(customUrl))
      throw new Error('customUrl is required for custom data source');
    return customUrl;
  }

  return buildUrl("/api/services/app/Entities/GetAll", {
    ...getEntityTypeIdentifierQueryParams(entityType),
    properties: overfetch === true ? getQueryProperties(param) : null,
    maxResultCount: 100,
    filter,
  });
};

export const getLayerEvents = (
  layerEvents: ICalendarLayersProps[],
  checked: string[],
): ICalendarEvent[] => {
  return checked
    .map((item) => {
      const found = layerEvents.find(({ id }) => id === item);
      // Map each event to include the layer's properties
      return found?.events?.map<ICalendarEvent>((event) => ({
        ...event,
        color: event.color ?? found.color,
        icon: event.icon ?? found.icon,
        showIcon: event.showIcon ?? found.showIcon,
        iconColor: event.iconColor ?? found.iconColor,
      }));
    })
    .filter(isDefined)
    .reduce((prev, curr) => [...prev, ...curr], []);
};

const evaluateFilterAsync = async (args: UseEvaluatedFilterArgs): Promise<string> => {
  const { filter, mappings, metadataAccessor } = args;

  if (!isDefined(filter)) return '';

  const preparedMappings: IMatchData[] = [];
  mappings.forEach((item) => {
    const { prepare, ...restItemProps } = item;
    const preparedData = isDefined(item.prepare) ? item.prepare(item.data) : item.data;
    preparedMappings.push({ ...restItemProps, data: preparedData });
  });

  // Evaluate the filters asynchronously
  const response = await evaluateDynamicFilters(
    [{ expression: filter } as IStoredFilter],
    preparedMappings,
    metadataAccessor,
  );

  // Return the evaluated filter expression or an empty string if it's not found
  const evaluated = response[0]?.expression;
  if (!isDefined(evaluated)) return '';
  return typeof evaluated === 'string' ? evaluated : JSON.stringify(evaluated);
};

// Using any types for item and formData parameters because these are dynamic objects
// with unknown structure that depend on the form/application context
export const evaluateFilters = async (
  item: ILayerWithMetadata,
  formData: object,
  globalState: IAnyObject,
  propertyMetadataAccessor: NestedPropertyMetadatAccessor | undefined,
): Promise<string> => {
  if (!isDefined(item.filters)) return '';

  const evaluatedFilters = await evaluateFilterAsync({
    filter: item.filters,
    mappings: [
      {
        match: 'data',
        data: formData,
      },
      {
        match: 'globalState',
        data: globalState,
      },
    ],
    metadataAccessor: propertyMetadataAccessor,
  });

  return evaluatedFilters;
};

export const isDateDisabled = (date: Date, minDate?: string, maxDate?: string): boolean => {
  // Reset time to start of day for accurate date comparison
  const dateToCheck = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  if (isNotNullOrWhiteSpace(minDate)) {
    const minDateObj = new Date(minDate);
    const minDateReset = new Date(minDateObj.getFullYear(), minDateObj.getMonth(), minDateObj.getDate());
    if (dateToCheck < minDateReset) return true;
  }

  if (isNotNullOrWhiteSpace(maxDate)) {
    const maxDateObj = new Date(maxDate);
    const maxDateReset = new Date(maxDateObj.getFullYear(), maxDateObj.getMonth(), maxDateObj.getDate());
    if (dateToCheck > maxDateReset) return true;
  }

  return false;
};

export const getDayStyles = (newDate: Date, minDate?: string, maxDate?: string): { style?: { backgroundColor: string; color: string; cursor: string; opacity?: number } } => {
  const dateToCheck = new Date(newDate.getFullYear(), newDate.getMonth(), newDate.getDate());
  const minDateObj = isNotNullOrWhiteSpace(minDate) ? new Date(minDate) : null;
  const maxDateObj = isNotNullOrWhiteSpace(maxDate) ? new Date(maxDate) : null;

  if (isDefined(minDateObj)) {
    const minDateReset = new Date(minDateObj.getFullYear(), minDateObj.getMonth(), minDateObj.getDate());
    if (dateToCheck < minDateReset) {
      return {
        style: { backgroundColor: '#d9d9d9', color: '#666666', cursor: 'not-allowed' },
      };
    }
  }

  if (isDefined(maxDateObj)) {
    const maxDateReset = new Date(maxDateObj.getFullYear(), maxDateObj.getMonth(), maxDateObj.getDate());
    if (dateToCheck > maxDateReset) {
      return {
        style: { backgroundColor: '#d9d9d9', color: '#666666', cursor: 'not-allowed', opacity: 0.6 },
      };
    }
  }

  return {};
};
