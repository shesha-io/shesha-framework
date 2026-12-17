import FileSaver from 'file-saver';
import { FC } from 'react';
import { getFileNameFromResponse } from '@/utils/fetchers';
import { IErrorInfo } from '@/interfaces/errorInfo';
import { HttpClientApi } from '@/providers';
import { isDefined, isNullOrWhiteSpace } from '../nullables';
import { useIndexedArray } from '@/hooks/useIndexedArray';

//#region validation

interface IErrorDetailsProps {
  error: IErrorInfo;
  showDetails?: boolean;
}
export const ErrorDetails: FC<IErrorDetailsProps> = ({ error, showDetails = false }) => {
  const validationErrors = useIndexedArray(error.validationErrors);
  return (
    <div>
      {showDetails && !isNullOrWhiteSpace(error.details) && <p>{error.details}</p>}
      {isDefined(validationErrors) && <ul>{validationErrors.map((e) => <li key={e.key}>{e.message}</li>)}</ul>}
    </div>
  );
};

//#endregion

interface IHasHttpClient {
  httpClient: HttpClientApi;
}

export interface IHasConfigurableItemId {
  itemId: string;
}

//#region Download as JSON
export interface IDownloadItemAsJsonPayload extends IHasHttpClient {
  id: string;
}
export interface IDownloadItemAsJsonResponse {
  id: string;
}
export const downloadAsJson = ({ httpClient, id }: IDownloadItemAsJsonPayload): Promise<IDownloadItemAsJsonResponse> => {
  const url = `/api/services/Shesha/FormConfiguration/GetJson?id=${id}`;
  return httpClient
    .get<BlobPart>(url, { responseType: 'blob' })
    .then((response) => {
      const fileName = getFileNameFromResponse(response) ?? 'form.json';
      FileSaver(new Blob([response.data]), fileName, { autoBom: false });
      return { id: id };
    });
};

//#endregion
