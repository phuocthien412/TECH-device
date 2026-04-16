import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axiosClient from '../api/axiosClient';

// Query keys
export const CMP_IMPORT_KEYS = {
    all: ['cmp', 'import'] as const,
    standardPrompt: () => [...CMP_IMPORT_KEYS.all, 'standard-prompt'] as const,
};

// Types
export interface DeviceImportPreviewResponse {
    // Defines what the preview response structure expects
    // Usually it returns the parsed array of devices
    [key: string]: any; 
}

/**
 * Fetch the standard AI instructions prompt for JSON scraping.
 */
export const useCmpImportStandardPrompt = (enabled = false) => {
    return useQuery({
        queryKey: CMP_IMPORT_KEYS.standardPrompt(),
        queryFn: async () => {
            const response = await axiosClient.get('/cmp/import/standard-prompt');
            return response.data?.data || response.data || 'No instructions found.';
        },
        enabled,
        staleTime: 60 * 60 * 1000, // Cache for 1 hour
    });
};

/**
 * Validates and previews the import JSON content.
 */
export const useCmpImportPreview = () => {
    return useMutation({
        mutationFn: async (formData: FormData) => {
            const response = await axiosClient.post('/cmp/import/preview', formData, {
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
        mutationFn: async (payload: any[]) => {
            const response = await axiosClient.post('/cmp/import/save', payload);
            return response.data;
        },
        onSuccess: () => {
            // Invalidate CMP devices queries so the new imports show up in the table immediately
            queryClient.invalidateQueries({ queryKey: ['cmpDevices'] });
            // Also invalidate counts and search indices if applicable
            queryClient.invalidateQueries({ queryKey: ['srlDevices', 'counts'] });
        },
    });
};
