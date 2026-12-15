import { useEffect, useMemo, useState } from 'react';
import { useGet } from '@/hooks/useGet';
import { JsonLogicFilter } from '@/interfaces/jsonLogic';
import { isEntityMetadata } from '@/interfaces/metadata';
import { useMetadataOrUndefined } from '@/providers';
import { IEntityTypeIdentifier } from '@/providers/sheshaApplication/publicApi/entities/models';
import { getEntityTypeIdentifierQueryParams } from '@/providers/metadataDispatcher/entities/utils';
import { isDefined } from '@/utils/nullables';
import { isRecord } from '@/utils/object';

const PREVIEW_DEBOUNCE_MS = 500;

interface EntitiesGetAllQueryParams {
  name?: string;
  module?: string;
  entityType?: string;
  filter?: string;
  maxResultCount?: number;
}

export type QueryPreviewState =
  { status: 'unavailable' } |
  { status: 'waiting' } |
  { status: 'idle' } |
  { status: 'loading' } |
  { status: 'ready'; totalCount: number } |
  { status: 'failed'; error: string; detail: string } |
  { status: 'unverifiable'; detail: string };

export const hasRuntimeExpressions = (logic: unknown): boolean => {
  if (Array.isArray(logic)) return logic.some(hasRuntimeExpressions);
  if (!isRecord(logic)) return false;
  return Object.entries(logic).some(([key, args]) =>
    key === 'evaluate' ||
    (key === 'is_satisfied' && Array.isArray(args) && typeof args[1] === 'string') ||
    hasRuntimeExpressions(args));
};

export const extractTotalCount = (data: unknown): number | undefined => {
  if (!isRecord(data)) return undefined;
  const result = isRecord(data['result']) ? data['result'] : data;
  const totalCount = result['totalCount'];
  return typeof totalCount === 'number' ? totalCount : undefined;
};

const GENERIC_PREVIEW_ERROR = 'the server returned an unexpected response';

const toReason = (message: string): string =>
  (message.split(/Inner Exception:\s*/).pop() ?? message)
    .replace(/The following errors were detected during validation\./g, '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*-\s*/, '').trim())
    .filter((line) => line !== '')
    .join('; ');

export const extractPreviewError = (payload: unknown): { error: string; detail: string } => {
  if (payload instanceof Error) return { error: payload.message, detail: payload.stack ?? payload.message };
  if (isRecord(payload)) {
    const error = payload['error'];
    if (isRecord(error)) {
      const details = typeof error['details'] === 'string' && error['details'].trim() !== '' ? error['details'].trim() : undefined;
      const message = typeof error['message'] === 'string' && error['message'].trim() !== '' ? error['message'].trim() : undefined;
      const validationMessages = Array.isArray(error['validationErrors'])
        ? error['validationErrors']
          .map((item) => isRecord(item) && typeof item['message'] === 'string' ? item['message'].trim() : '')
          .filter((item) => item !== '')
        : [];
      const detail = [message, details ?? validationMessages.join('\n')].filter(isDefined).filter((part) => part !== '').join('\n');
      const sources = validationMessages.length > 0 ? validationMessages : details !== undefined ? [details] : [];
      const reasons = Array.from(new Set(sources.map(toReason).filter((reason) => reason !== '')));
      if (reasons.length > 0) return { error: reasons.join('; '), detail };
      if (detail !== '') return { error: detail, detail };
    }
  }
  return { error: GENERIC_PREVIEW_ERROR, detail: GENERIC_PREVIEW_ERROR };
};

interface UseQueryPreviewArgs {
  logic: JsonLogicFilter | undefined;
  enabled: boolean;
  hasErrors: boolean;
}

export const useQueryPreview = ({ logic, enabled, hasErrors }: UseQueryPreviewArgs): QueryPreviewState => {
  const metadata = useMetadataOrUndefined()?.metadata;
  const entityTypeId = useMemo<string | IEntityTypeIdentifier | undefined>(() => {
    if (!isEntityMetadata(metadata) || typeof metadata.entityType !== 'string') return undefined;
    return typeof metadata.entityModule === 'string'
      ? { name: metadata.entityType, module: metadata.entityModule }
      : metadata.entityType;
  }, [metadata]);
  const { refetch } = useGet<unknown, unknown, EntitiesGetAllQueryParams>('/api/services/app/Entities/GetAll', { lazy: true });
  const [requestState, setRequestState] = useState<{ key: string; state: QueryPreviewState }>({ key: '', state: { status: 'idle' } });
  const logicKey = isDefined(logic) ? JSON.stringify(logic) : '';
  const requestKey = `${logicKey}|${JSON.stringify(entityTypeId)}`;
  const expressionsPresent = hasRuntimeExpressions(logic);

  useEffect(() => {
    if (!enabled || !isDefined(entityTypeId) || hasErrors || expressionsPresent) return undefined;

    const controller = new AbortController();
    const isAborted = (): boolean => controller.signal.aborted;
    const timer = setTimeout(() => {
      const idParams = getEntityTypeIdentifierQueryParams(entityTypeId);
      const queryParams: EntitiesGetAllQueryParams = { maxResultCount: 1 };
      if (isDefined(idParams.name)) queryParams.name = idParams.name;
      if (isDefined(idParams.module)) queryParams.module = idParams.module;
      if (isDefined(idParams.entityType)) queryParams.entityType = idParams.entityType;
      if (logicKey) queryParams.filter = logicKey;

      const settle = (state: QueryPreviewState): void => setRequestState({ key: requestKey, state });
      const unverifiable = (failure: { error: string; detail: string }): QueryPreviewState =>
        ({ status: 'unverifiable', detail: failure.detail });

      const classifyFailure = (payload: unknown): void => {
        const failure = extractPreviewError(payload);
        if (!logicKey) {
          settle(unverifiable(failure));
          return;
        }
        const baselineParams: EntitiesGetAllQueryParams = { ...queryParams };
        delete baselineParams.filter;
        refetch({ queryParams: baselineParams, signal: controller.signal })
          .then((baseline) => {
            if (isAborted()) return;
            settle(extractTotalCount(baseline) !== undefined
              ? { status: 'failed', error: `The query isn't valid: ${failure.error}`, detail: failure.detail }
              : unverifiable(failure));
          })
          .catch(() => {
            if (isAborted()) return;
            settle(unverifiable(failure));
          });
      };

      refetch({ queryParams, signal: controller.signal })
        .then(async (data) => {
          if (isAborted()) return;
          const totalCount = extractTotalCount(data);
          if (totalCount !== undefined) {
            settle({ status: 'ready', totalCount });
            return;
          }
          const payload: unknown = data instanceof Response ? await data.json().catch(() => undefined) : data;
          if (isAborted()) return;
          classifyFailure(payload);
        })
        .catch((error: unknown) => {
          if (isAborted()) return;
          classifyFailure(error);
        });
    }, PREVIEW_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [enabled, entityTypeId, hasErrors, expressionsPresent, logicKey, requestKey, refetch]);

  if (!enabled || !isDefined(entityTypeId)) return { status: 'unavailable' };
  if (expressionsPresent) return { status: 'waiting' };
  if (hasErrors) return { status: 'idle' };
  return requestState.key === requestKey ? requestState.state : { status: 'loading' };
};
