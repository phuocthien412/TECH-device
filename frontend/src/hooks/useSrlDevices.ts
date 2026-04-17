import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import axiosClient from '../api/axiosClient';
import type { Device, ApiResponse } from '../types/device';

interface BaseDeviceListParams {
    skip?: number;
    limit?: number;
    search?: string;
    enabled?: boolean;
}

export const useSrlDevicesList = (params: BaseDeviceListParams) => {
    return useQuery({
        queryKey: ['srlDevices', params.skip, params.limit, params.search],
        queryFn: async () => {
            const res = await axiosClient.get<ApiResponse<Device[]>>('/srl/devices', {
                params: {
                    skip: params.skip,
                    limit: params.limit,
                    ...(params.search ? { search: params.search } : {})
                }
            });
            const data = (res as unknown as ApiResponse<Device[]>).data;
            return Array.isArray(data) ? data : [];
        },
        enabled: params.enabled,
        placeholderData: keepPreviousData,
        staleTime: 5 * 60 * 1000,
    });
};

export const useSrlAllDevices = () => {
    return useQuery({
        queryKey: ['srlAllDevices'],
        queryFn: async () => {
            const res = await axiosClient.get<ApiResponse<Device[]>>('/srl/devices', {
                params: { limit: 10000 }
            });
            const apiData = res as unknown as ApiResponse<Device[]>;
            return apiData.success && Array.isArray(apiData.data) ? apiData.data : [];
        },
        staleTime: 5 * 60 * 1000,
    });
};

export const useSrlDevicesCount = (search?: string) => {
    return useQuery({
        queryKey: ['srlDevicesCount', search || ''],
        queryFn: async () => {
            const res = await axiosClient.get<ApiResponse<{ count: number }>>('/srl/devices/count', {
                params: search ? { search } : undefined
            });
            const apiRes = res as unknown as ApiResponse<{ count: number }>;
            return apiRes.success ? apiRes.data.count : 0;
        },
        staleTime: 5 * 60 * 1000,
    });
};

export const useUpdateSrlDeviceNote = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ id, note, display }: { id: string, note: string, display: any }) => {
            const newDisplay = { ...display, Note: note };
            const res = await axiosClient.put(`/srl/devices/${id}`, { display: newDisplay });
            return (res as any).data || res;
        },
        onSuccess: (_, variables) => {
            // Invalidate lists and specific device cache
            queryClient.invalidateQueries({ queryKey: ['srlDevices'] });
            queryClient.invalidateQueries({ queryKey: ['srlDevice', variables.id] });
        }
    });
};

export const useDeleteSrlDevice = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (id: string) => {
            return await axiosClient.delete(`/srl/devices/${id}`);
        },
        onSuccess: (_, id) => {
            queryClient.invalidateQueries({ queryKey: ['srlDevices'] });
            queryClient.invalidateQueries({ queryKey: ['srlDevicesCount'] });
            queryClient.removeQueries({ queryKey: ['srlDevice', id] });
        }
    });
};

export const useSrlDevice = (id?: string) => {
    return useQuery({
        queryKey: ['srlDevice', id],
        queryFn: async () => {
            if (!id) throw new Error('ID Required');
            const res = await axiosClient.get(`/srl/devices/${id}`);
            return (res as any).data || res;
        },
        enabled: Boolean(id),
        staleTime: 5 * 60 * 1000,
    });
};
export const useUpdateSrlDevice = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ id, payload }: { id: string, payload: any }) => {
            const res = await axiosClient.put(`/srl/devices/${id}`, payload);
            return (res as any).data || res;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['srlDevices'] });
            queryClient.invalidateQueries({ queryKey: ['srlDevice', variables.id] });
        }
    });
};

export const useSyncServiceActions = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ deviceId, status, startDate, endDate }: { deviceId: string, status: string, startDate: string, endDate?: string }) => {
            const res = await axiosClient.get(`/srl/service-actions`, { params: { device_id: deviceId } });
            const actions = ((res as any).data?.data || []) as any[];
            const match = actions.find((action) => action.status === status) || actions[0];

            if (match?._id) {
                return await axiosClient.put(`/srl/service-actions/${match._id}`, { status, start_date: startDate, end_date: endDate || undefined });
            } else {
                return await axiosClient.post('/srl/service-actions', { device_id: deviceId, status, start_date: startDate, end_date: endDate || undefined });
            }
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['srlDevice', variables.deviceId] });
        }
    });
};

export const useDeleteServiceActionsByDevice = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (deviceId: string) => {
            const res = await axiosClient.get(`/srl/service-actions`, { params: { device_id: deviceId } });
            const actions = ((res as any).data?.data || []) as any[];
            for (const action of actions) {
                await axiosClient.delete(`/srl/service-actions/${action._id}`);
            }
        },
        onSuccess: (_, deviceId) => {
            queryClient.invalidateQueries({ queryKey: ['srlDevice', deviceId] });
        }
    });
};

export const useSaveImportSrlDevices = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (payload: any[]) => {
            const res = await axiosClient.post('/srl/import/save', payload);
            return (res as any).data || res;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['srlDevices'] });
            queryClient.invalidateQueries({ queryKey: ['srlDevicesCount'] });
        }
    });
};

export const useSmartImportPrompt = () => {
    return useQuery({
        queryKey: ['smartImportPrompt'],
        queryFn: async () => {
            const res = await axiosClient.get('/srl/import/standard-prompt');
            return (res as any).data?.data || (res as any).data || 'No instructions found.';
        },
        staleTime: Infinity,
    });
};

export const useSmartImportPreview = () => {
    return useMutation({
        mutationFn: async (textData: string) => {
            const formData = new FormData();
            formData.append('content', textData);
            const res = await axiosClient.post('/srl/import/preview', formData, {
                transformRequest: [(data, headers) => {
                    delete headers['Content-Type'];
                    return data;
                }],
            });
            return (res as any).data || res;
        }
    });
};
