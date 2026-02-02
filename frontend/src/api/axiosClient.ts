// src/api/axiosClient.ts
// Version: 1.0 - Axios Client with Interceptors
import axios from 'axios';

const axiosClient = axios.create({
    baseURL: import.meta.env.VITE_FILE_BASE_URL + '/api/v1', // Trỏ về Backend FastAPI
    headers: {
        'Content-Type': 'application/json',
    },
    withCredentials: true, // BẮT BUỘC: Để gửi/nhận Cookie HttpOnly
});

// Interceptor: Xử lý Response & Lỗi toàn cục
axiosClient.interceptors.response.use(
    (response) => {
        // Trả về data trực tiếp nếu cấu trúc backend là { success, data, ... }
        return response.data;
    },
    async (error) => {
        const originalRequest = error.config;

        // Bỏ qua nếu là request logout hoặc request check auth ban đầu để tránh loop
        if (originalRequest.url.includes('/auth/logout')) {
            return Promise.reject(error);
        }

        // Xử lý lỗi 401 (Unauthorized)
        if (error.response?.status === 401 && !originalRequest._retry) {
            originalRequest._retry = true; // Đánh dấu đã retry

            try {
                // Gọi API Refresh Token
                await axiosClient.post('/auth/refresh');
                // Nếu thành công, gọi lại request ban đầu
                return axiosClient(originalRequest);
            } catch (refreshError) {
                // Nếu refresh thất bại -> Logout thật
                console.error('Refresh token failed:', refreshError);
                localStorage.removeItem('isLoggedIn');
                window.location.href = '/login';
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
