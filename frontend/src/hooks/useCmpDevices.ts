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
        },
    });
};
