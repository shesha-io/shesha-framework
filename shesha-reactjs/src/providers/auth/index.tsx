import {
  createContext,
  FC,
  RefObject,
  PropsWithChildren,
  useContext,
  useLayoutEffect,
  useEffect,
  useState,
} from 'react';
import { URL_HOME_PAGE, URL_LOGIN_PAGE } from '@/shesha-constants';
import { useShaRouting } from '@/providers/shaRouting';
import { AuthenticatorEvents, useAuthenticatorInstance } from './authenticator';
import { AuthenticationState, IAuthenticator } from './models';
import { useHttpClient } from '../sheshaApplication/publicApi/http/hooks';
import { useSheshaApplication } from '../sheshaApplication';
import { useSettings } from '../settings';
import { App } from 'antd';

import { isDefined } from '@/utils/nullables';

export interface IAuthProviderRefProps {
  anyOfPermissionsGranted?: (permissions: string[]) => boolean;
  getIsLoggedIn: () => boolean;
}

interface IAuthProviderProps {
  /**
   * What the token name should be
   *
   * TODO: The whole authorization and storing of token needs to be reviewed
   */
  tokenName: string;

  /**
   * URL that that the user should be redirected to if they're not authorized. Default is /login
   */
  unauthorizedRedirectUrl?: string | undefined;

  /**
   * Home page url. Default is `/`
   */
  homePageUrl?: string | undefined;

  authRef?: RefObject<IAuthProviderRefProps | undefined> | undefined;
}

const AuthenticatorContext = createContext<IAuthenticator | undefined>(undefined);

const AuthProvider: FC<PropsWithChildren<IAuthProviderProps>> = ({
  children,
  tokenName = '',
  unauthorizedRedirectUrl = URL_LOGIN_PAGE,
  homePageUrl = URL_HOME_PAGE,
  authRef,
}) => {
  const httpClient = useHttpClient();
  const shaRouter = useShaRouting();
  const app = useSheshaApplication();
  const settings = useSettings();
  const { notification } = App.useApp();

  const [authenticator] = useAuthenticatorInstance({
    httpClient,
    settings,
    shaRouter: shaRouter,
    tokenName,
    homePageUrl,
    unauthorizedRedirectUrl,
    onSetRequestHeaders: (headers) => {
      // set application headers
      app.setRequestHeaders(headers);
    },
    onTokenExpired: () => {
      notification.info({ title: 'Your session has expired. Please log in again.' });
    },
  });

  useLayoutEffect(() => {
    if (isDefined(authRef))
      authRef.current = {
        anyOfPermissionsGranted: authenticator.anyOfPermissionsGranted,
        getIsLoggedIn: () => authenticator.isLoggedIn,
      };
  }, [authRef, authenticator]);

  return (
    <AuthenticatorContext.Provider value={authenticator}>
      {children}
    </AuthenticatorContext.Provider>
  );
};

const useAuthOrUndefined = (): IAuthenticator | undefined => {
  return useContext(AuthenticatorContext);
};

const useAuth = (): IAuthenticator => {
  const context = useAuthOrUndefined();
  if (context === undefined)
    throw new Error('useAuth must be used within a AuthProvider');

  return context;
};

const useAuthSubscription = (instance: IAuthenticator, eventType: AuthenticatorEvents): object => {
  const [dummy, forceUpdate] = useState({});
  useEffect(() => {
    return instance.subscribe(eventType, () => forceUpdate({}));
  }, [instance, eventType]);

  return dummy;
};

const useAuthState = (): AuthenticationState => {
  const instance = useAuth();

  useAuthSubscription(instance, 'state');

  return instance.state;
};

export default AuthProvider;

export { AuthProvider, useAuth, useAuthOrUndefined, useAuthState, type IAuthenticator };
