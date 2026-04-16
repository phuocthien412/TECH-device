import { useMutation } from '@tanstack/react-query';
import axiosClient from '../api/axiosClient';

interface UploadResponse {
    success: boolean;
    data: {
        url: string;
        filename: string;
        id: string;
        full_url: string;
    };
    message: string;
}

interface UseImageUploadOptions {
    folder?: string;
    onSuccess?: (data: UploadResponse['data']) => void;
    onError?: (error: Error) => void;
}

export const useImageUpload = (options?: UseImageUploadOptions) => {
    return useMutation({
        mutationFn: async (file: File) => {
            const formData = new FormData();
            formData.append('file', file);
            if (options?.folder) {
                formData.append('folder', options.folder);
            }

            const response = await axiosClient.post<UploadResponse>('/uploads/images', formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
            });
            return response.data; // Cấu trúc trả về trong API response.data bên backend
        },
        onSuccess: (data) => {
            if (options?.onSuccess && data.data) {
                options.onSuccess(data.data);
            }
        },
        onError: (error: Error) => {
            if (options?.onError) {
                options.onError(error);
            }
        },
    });
};
