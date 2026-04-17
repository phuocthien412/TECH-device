import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axiosClient from '../api/axiosClient';
import type { CmpDevice } from '../types/cmp';

export const useCmpDevice = (id?: string) => {
    return useQuery<CmpDevice>({
        queryKey: ['cmpDevice', id],
        queryFn: async () => {
            if (!id) throw new Error('ID is required');
            const res = await axiosClient.get(`/cmp/devices/${id}`);
            const data = (res as any).data || res;
            if (data && typeof data === 'object' && 'data' in data && !('name' in data)) {
                return data.data;
            }
            return data;
        },
        enabled: Boolean(id),
        staleTime: 5 * 60 * 1000,
    });
};

export const useUpdateCmpDevice = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ id, payload }: { id: string; payload: any }) => {
            const res = await axiosClient.put(`/cmp/devices/${id}`, payload);
            return (res as any).data || res;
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
            const res = await axiosClient.delete(`/cmp/devices/${id}`);
            return (res as any).data || res;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['cmpDevicesList'] });
            queryClient.invalidateQueries({ queryKey: ['cmpDevicesCount'] });
        },
    });
};

export const useCmpAllDevices = () => {
    return useQuery({
        queryKey: ['cmpAllDevices'],
        queryFn: async () => {
            const res = await axiosClient.get('/cmp/devices', {
                params: { limit: 10000 }
            });
            const data = (res as any).data || res;
            return Array.isArray(data) ? data : [];
        },
        staleTime: 5 * 60 * 1000,
    });
};

export const useCmpDevicesList = (params: Record<string, unknown>) => {
    return useQuery<CmpDevice[]>({
        queryKey: ['cmpDevicesList', params],
        queryFn: async () => {
            const res = await axiosClient.get('/cmp/devices', {
                params,
                paramsSerializer: { indexes: null },
            });
            return (res as any).data as CmpDevice[];
        },
        staleTime: 5 * 60 * 1000,
        keepPreviousData: true,
    } as any);
};

export const useCmpDevicesCount = (params: Record<string, unknown>) => {
    // Remove skip, limit for count endpoint
    const { skip, limit, ...countParams } = params;
    return useQuery<number>({
        queryKey: ['cmpDevicesCount', countParams],
        queryFn: async () => {
            const res = await axiosClient.get('/cmp/devices/count', {
                params: countParams,
                paramsSerializer: { indexes: null },
            });
            return (res as any).data?.count || 0;
        },
        staleTime: 5 * 60 * 1000,
        keepPreviousData: true,
    } as any);
};
