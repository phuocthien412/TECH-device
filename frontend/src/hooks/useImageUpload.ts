import { useMutation } from '@tanstack/react-query';
import axios from 'axios';

export const useImageUpload = () => {
    const mutation = useMutation({
        mutationFn: async ({ file, folder }: { file: File, folder?: string }) => {
            const formData = new FormData();
            formData.append('file', file);
            if (folder) {
                formData.append('folder', folder);
            }

            // The global module augmentation changes axios return type, but we use raw axios here.
            const response: any = await axios.post(
                import.meta.env.VITE_FILE_BASE_URL + '/api/v1/uploads/images', 
                formData, 
                { withCredentials: true }
            );
            return response.data?.data?.url ?? '';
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
