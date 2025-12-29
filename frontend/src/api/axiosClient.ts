// src/api/axiosClient.ts
// Version: 1.0 - Axios Client with Interceptors
import axios from 'axios';

const axiosClient = axios.create({
    baseURL: import.meta.env.VITE_FILE_BASE_URL+'/api/v1', // Trỏ về Backend FastAPI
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
    (error) => {
        console.error('Axios interceptor error:', error);
        
        // Xử lý lỗi 401 (Unauthorized) -> Đá về trang login
        if (error.response?.status === 401) {
            localStorage.removeItem('isLoggedIn');
            window.location.href = '/login';
            return Promise.reject(new Error('Unauthorized access'));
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
