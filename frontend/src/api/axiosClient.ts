// src/api/axiosClient.ts
// Version: 1.0 - Axios Client with Interceptors
import axios from 'axios';
import { clearAppCaches } from '../utils/auth';

const axiosClient = axios.create({
    baseURL: import.meta.env.VITE_FILE_BASE_URL + '/api/v1', // Trỏ về Backend FastAPI
    headers: {
        'Content-Type': 'application/json',
    },
    withCredentials: true, // BẮT BUỘC: Để gửi/nhận Cookie HttpOnly
});

// Cache for deduplicating identical requests in flight
const inflightRequests = new Map<string, Promise<any>>();

// Helper to wrap the GET method for deduplication
const originalGet = axiosClient.get.bind(axiosClient);

// @ts-ignore - Override get with deduplication logic
axiosClient.get = (url: string, config?: any) => {
    const key = `${url}?${JSON.stringify(config?.params || {})}`;
    
    if (inflightRequests.has(key)) {
        return inflightRequests.get(key);
    }

    const promise = originalGet(url, config).finally(() => {
        // Clear from map after a short delay (100ms) to allow the same data 
        // to be reused for near-simultaneous calls (like React Strict Mode)
        // but still allow fresh data to be fetched later.
        setTimeout(() => inflightRequests.delete(key), 100);
    });

    inflightRequests.set(key, promise);
    return promise;
};

// Variables to handle singleton refresh
let isRefreshing = false;
let refreshSubscribers: ((token?: string) => void)[] = [];

const onRefreshed = () => {
    refreshSubscribers.map(cb => cb());
    refreshSubscribers = [];
};

const addRefreshSubscriber = (cb: () => void) => {
    refreshSubscribers.push(cb);
};

// Interceptor: Xử lý Response & Lỗi toàn cục
axiosClient.interceptors.response.use(
    (response) => {
        // Trả về data trực tiếp nếu cấu trúc backend là { success, data, ... }
        return response.data;
    },
    async (error) => {
        const originalRequest = error.config;

        // Network error hoặc request bị cancel
        if (!originalRequest) {
            return Promise.reject(error);
        }

        // Bỏ qua nếu là request logout, refresh, hoặc login để tránh loop
        if (
            originalRequest.url.includes('/auth/logout') ||
            originalRequest.url.includes('/auth/refresh') ||
            originalRequest.url.includes('/auth/login')
        ) {
            return Promise.reject(error);
        }

        // Xử lý lỗi 503 Service Unavailable (Lockdown)
        if (error.response?.status === 503) {
            if (window.location.pathname !== '/503') {
                window.location.href = '/503';
            }
            return Promise.reject(error);
        }

        // Xử lý lỗi 401 (Unauthorized)
        if (error.response?.status === 401 && !originalRequest._retry) {
            // Check if user is already logged out (e.g. from another tab or previous failed refresh)
            const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
            if (!isLoggedIn) {
                // If not logged in, don't try to refresh, just go to login
                if (window.location.pathname !== '/login') {
                    window.location.href = '/login';
                }
                return Promise.reject(error);
            }

            if (isRefreshing) {
                // Wait for the current refresh to complete
                return new Promise(resolve => {
                    addRefreshSubscriber(() => {
                        resolve(axiosClient(originalRequest));
                    });
                });
            }

            originalRequest._retry = true;
            isRefreshing = true;

            try {
                // Gọi API Refresh Token
                await axiosClient.post('/auth/refresh');
                isRefreshing = false;
                onRefreshed();
                // Nếu thành công, gọi lại request ban đầu
                return axiosClient(originalRequest);
            } catch (refreshError) {
                isRefreshing = false;
                refreshSubscribers = []; // Clear pending requests để tránh treo
                localStorage.removeItem('isLoggedIn');
                localStorage.removeItem('userRole');
                clearAppCaches();
                if (window.location.pathname !== '/login') {
                    window.location.href = '/login';
                }
                return Promise.reject(refreshError);
            }
        }

        // Ensure we always have an error message
        const errorMessage = error.response?.data?.detail ||
            error.response?.data?.message ||
            error.message ||
            'Network error occurred';

        // Create a more structured error for better handling
        const structuredError = {
            ...error,
            message: errorMessage,
            response: error.response
        };

        return Promise.reject(structuredError);
    }
);

export default axiosClient;
