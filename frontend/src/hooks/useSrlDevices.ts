import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import axiosClient from '../api/axiosClient';
import type { Device, ApiResponse } from '../types/device';

interface BaseDeviceListParams {
    skip?: number;
    limit?: number;
    search?: string;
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
        placeholderData: keepPreviousData,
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
