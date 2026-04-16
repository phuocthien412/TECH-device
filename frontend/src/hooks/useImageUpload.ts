import { useMutation } from '@tanstack/react-query';
import axios from 'axios';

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

export const useImageUpload = () => {
    const mutation = useMutation({
        mutationFn: async ({ file, folder }: { file: File, folder?: string }) => {
            const formData = new FormData();
            formData.append('file', file);
            if (folder) {
                formData.append('folder', folder);
            }

            const response = await axios.post<UploadResponse | any>(
                import.meta.env.VITE_FILE_BASE_URL + '/api/v1/uploads/images', 
                formData, 
                { withCredentials: true }
            );
            const data = response.data as any;
            return (data?.url || data?.data?.url || '') as string;
        }
    });

    return {
        uploadImage: async (file: File, folder?: string): Promise<string> => {
            return await mutation.mutateAsync({ file, folder });
        },
        isUploading: mutation.isPending,
        error: mutation.error
    };
};
