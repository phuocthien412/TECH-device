import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axiosClient from '../api/axiosClient';
import type { CmpDevice } from '../types/cmp';
import type { ApiResponse } from '../types/device';

export const useCmpDevice = (id?: string) => {
    return useQuery<CmpDevice>({
        queryKey: ['cmpDevice', id],
        queryFn: async () => {
            if (!id) throw new Error('ID is required');
            const res = await axiosClient.get<ApiResponse<CmpDevice>>(`/cmp/devices/${id}`);
            return res.data;
        },
        enabled: Boolean(id),
        staleTime: 5 * 60 * 1000,
    });
};

export const useUpdateCmpDevice = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ id, payload }: { id: string; payload: Partial<CmpDevice> }) => {
            const res = await axiosClient.put<ApiResponse<CmpDevice>>(`/cmp/devices/${id}`, payload);
            return res.data;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['cmpDevice', variables.id] });
            queryClient.invalidateQueries({ queryKey: ['cmpDevicesList'] });
        },
    });
};

export const useDeleteCmpDevice = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (id: string) => {
            const res = await axiosClient.delete<ApiResponse<null>>(`/cmp/devices/${id}`);
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['cmpDevicesList'] });
            queryClient.invalidateQueries({ queryKey: ['cmpDevicesCount'] });
        },
    });
};

export const useCmpAllDevices = () => {
    return useQuery<CmpDevice[]>({
        queryKey: ['cmpAllDevices'],
        queryFn: async () => {
            const res = await axiosClient.get<ApiResponse<CmpDevice[]>>('/cmp/devices', {
                params: { limit: 10000 },
            });
            return Array.isArray(res.data) ? res.data : [];
        },
        staleTime: 5 * 60 * 1000,
    });
};

export const useCmpDevicesList = (params: Record<string, unknown>) => {
    return useQuery<CmpDevice[]>({
        queryKey: ['cmpDevicesList', params],
        queryFn: async () => {
            const res = await axiosClient.get<ApiResponse<CmpDevice[]>>('/cmp/devices', {
                params,
                paramsSerializer: { indexes: null },
            });
            return res.data ?? [];
        },
        staleTime: 5 * 60 * 1000,
        placeholderData: (prev) => prev,
    });
};

export const useCmpDevicesCount = (params: Record<string, unknown>) => {
    const { skip: _skip, limit: _limit, ...countParams } = params;
    return useQuery<number>({
        queryKey: ['cmpDevicesCount', countParams],
        queryFn: async () => {
            const res = await axiosClient.get<ApiResponse<{ count: number }>>('/cmp/devices/count', {
                params: countParams,
                paramsSerializer: { indexes: null },
            });
            return res.data?.count ?? 0;
        },
        staleTime: 5 * 60 * 1000,
        placeholderData: (prev) => prev,
    });
};
