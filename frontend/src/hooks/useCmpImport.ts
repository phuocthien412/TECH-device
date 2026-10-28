import { useMutation, useQueryClient } from '@tanstack/react-query';
import axiosClient from '../api/axiosClient';
import type { ApiResponse } from '../types/device';

// Query keys
export const CMP_IMPORT_KEYS = {
    all: ['cmp', 'import'] as const,
};

// Types
export interface DeviceImportPreviewItem {
    name?: string;
    brand?: string;
    category?: string;
    display?: Record<string, unknown>;
    [key: string]: unknown;
}

/**
 * Validates and previews the import JSON content.
 */
export const useCmpImportPreview = () => {
    return useMutation({
        mutationFn: async (formData: FormData) => {
            const response = await axiosClient.post<ApiResponse<DeviceImportPreviewItem[]>>('/cmp/import/preview', formData, {
                transformRequest: [(data, headers) => {
                    delete headers['Content-Type'];
                    return data;
                }],
            });
            return response.data;
        },
    });
};

/**
 * Saves the finalized import JSON to the database.
 */
export const useCmpImportSave = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (payload: DeviceImportPreviewItem[]) => {
            const response = await axiosClient.post<ApiResponse<unknown>>('/cmp/import/save', payload);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['cmpDevices'] });
            queryClient.invalidateQueries({ queryKey: ['srlDevices', 'counts'] });
        },
    });
};
