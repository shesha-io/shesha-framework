import { getAccessToken } from './auth';
import { getLocalizationOrDefault } from './localization';
import { getCustomHeaders, getTenantId } from './multitenancy';

import { isDefined, isNotEmpty, isNotNullOrWhiteSpace } from '@/utils/nullables';

interface IOptions {
  addCustomHeaders?: boolean;
}
/**
 * Retrieves the request headers for the application
 */
export const requestHeaders = (tokenName: string, options: IOptions = {}): { [key: string]: string } => {
  const headers: { [key: string]: string } = {};

  const tokenResult = getAccessToken(tokenName);

  const token = isDefined(tokenResult) ? (tokenResult.accessToken) : tokenResult;

  if (isNotNullOrWhiteSpace(token)) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  headers['.AspNetCore.Culture'] = getLocalizationOrDefault();

  const tenantId = getTenantId();

  if (isNotEmpty(tenantId)) {
    headers['Abp.TenantId'] = tenantId.toString();
  }

  if (options.addCustomHeaders === true) {
    const additionalHeaders = getCustomHeaders();

    additionalHeaders.forEach(([key, value]) => {
      if (isNotNullOrWhiteSpace(key) && isDefined(value) && Boolean(value)) {
        headers[key] = value.toString();
      }
    });
  }

  return headers;
};
