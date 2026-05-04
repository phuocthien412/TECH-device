import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axiosClient from '../api/axiosClient';
import type { ApiResponse } from '../types/admin';
import type { ServiceActionRecord } from '../types/device';

export const useServiceActions = (params: { start_date?: string; end_date?: string; device_id?: string; action_type?: string }) => {
    return useQuery({
        queryKey: ['serviceActions', params],
        queryFn: async () => {
            const res = await axiosClient.get<ApiResponse<ServiceActionRecord[]>>('/srl/service-actions', { params });
            return res.success && Array.isArray(res.data) ? res.data : [];
        },
        staleTime: 5 * 60 * 1000,
    });
};

export const useCreateServiceAction = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (payload: Partial<ServiceActionRecord>) => {
            const res = await axiosClient.post('/srl/service-actions', payload);
            return res;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['serviceActions'] });
        }
    });
};

export const useDeleteServiceAction = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (id: string) => {
            const res = await axiosClient.delete(`/srl/service-actions/${id}`);
            return res;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['serviceActions'] });
        }
    });
};
