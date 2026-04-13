import axios from 'axios';
import type { AxiosRequestConfig } from 'axios';
import { clearAppCaches, getAuthSessionId } from '../utils/auth';

const axiosClient = axios.create({
    baseURL: import.meta.env.VITE_FILE_BASE_URL + '/api/v1',
    headers: {
        'Content-Type': 'application/json',
    },
    withCredentials: true,
});

type ExtendedAxiosConfig = AxiosRequestConfig & {
    _retry?: boolean;
    _authSessionId?: string;
};

const inflightRequests = new Map<string, Promise<unknown>>();

const originalGet = axiosClient.get.bind(axiosClient);

const deduplicatedGet = <T = unknown, R = unknown, D = unknown>(
    url: string,
    config?: AxiosRequestConfig<D>
): Promise<R> => {
    const key = `${url}?${JSON.stringify(config?.params || {})}`;
    
    if (inflightRequests.has(key)) {
        return inflightRequests.get(key) as Promise<R>;
    }

    const promise = originalGet<T, R, D>(url, config).finally(() => {

        setTimeout(() => inflightRequests.delete(key), 100);
    });

    inflightRequests.set(key, promise);
    return promise;
};

axiosClient.get = deduplicatedGet as typeof axiosClient.get;

// Variables to handle singleton refresh
let isRefreshing = false;
let refreshSubscribers: ((token?: string) => void)[] = [];

export const resetAxiosAuthState = (): void => {
    isRefreshing = false;
    refreshSubscribers = [];
    inflightRequests.clear();
};

const onRefreshed = () => {
    refreshSubscribers.map(cb => cb());
    refreshSubscribers = [];
};

const addRefreshSubscriber = (cb: () => void) => {
    refreshSubscribers.push(cb);
};

axiosClient.interceptors.request.use((config) => {
    const cfg = config as ExtendedAxiosConfig;
    cfg._authSessionId = getAuthSessionId() || '';
    return config;
});

axiosClient.interceptors.response.use(
    (response) => {
        return response.data;
    },
    async (error) => {
        const originalRequest = error.config as ExtendedAxiosConfig | undefined;

        if (!originalRequest) {
            return Promise.reject(error);
        }

        const requestUrl = originalRequest.url || '';
        const requestSessionId = originalRequest._authSessionId || '';
        const currentSessionId = getAuthSessionId() || '';

        if (
            requestUrl.includes('/auth/logout') ||
            requestUrl.includes('/auth/refresh') ||
            requestUrl.includes('/auth/login')
        ) {
            return Promise.reject(error);
        }

        if (error.response?.status === 503) {
            if (window.location.pathname !== '/503') {
                window.location.href = '/503';
            }
            return Promise.reject(error);
        }

        if (error.response?.status === 401 && !originalRequest._retry) {

            if (requestSessionId && currentSessionId && requestSessionId !== currentSessionId) {
                return Promise.reject(error);
            }

            const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
            if (!isLoggedIn) {

                if (window.location.pathname !== '/login') {
                    window.location.href = '/login';
                }
                return Promise.reject(error);
            }

            if (isRefreshing) {

                return new Promise(resolve => {
                    addRefreshSubscriber(() => {
                        resolve(axiosClient(originalRequest));
                    });
                });
            }

            originalRequest._retry = true;
            isRefreshing = true;

            try {

                await axiosClient.post('/auth/refresh');
                isRefreshing = false;
                onRefreshed();

                return axiosClient(originalRequest);
            } catch (refreshError) {
                isRefreshing = false;
                refreshSubscribers = []; 

                if (requestSessionId && currentSessionId && requestSessionId !== currentSessionId) {
                    return Promise.reject(refreshError);
                }

                localStorage.removeItem('isLoggedIn');
                localStorage.removeItem('userRole');
                clearAppCaches();
                if (window.location.pathname !== '/login') {
                    window.location.href = '/login';
                }
                return Promise.reject(refreshError);
            }
        }

        const errorMessage = error.response?.data?.detail ||
            error.response?.data?.message ||
            error.message ||
            'Network error occurred';

        const structuredError = {
            ...error,
            message: errorMessage,
            response: error.response
        };

        return Promise.reject(structuredError);
    }
);

export default axiosClient;
