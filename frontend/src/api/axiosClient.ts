// src/api/axiosClient.ts
// Version: 1.0 - Axios Client with Interceptors
import axios from 'axios';

const axiosClient = axios.create({
    baseURL: 'http://localhost:8000/api/v1', // Trỏ về Backend FastAPI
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
        // Xử lý lỗi 401 (Unauthorized) -> Đá về trang login
        if (error.response?.status === 401) {
            localStorage.removeItem('isLoggedIn');
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

export default axiosClient;
