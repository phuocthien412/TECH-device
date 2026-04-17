import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axiosClient from '../api/axiosClient';
import type { RoleItem } from '../types/admin';



export const useRoles = () => {
    return useQuery({
        queryKey: ['roles'],
        queryFn: async () => {
            const response = await axiosClient.get('/roles');
            return ((response as any).data || []) as RoleItem[];
        },
        staleTime: 60 * 60 * 1000, // 1 hour
    });
};



export const useCreateRole = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (payload: { key: string; name: string; description?: string; department_id?: string; permissions?: string[] }) => {
            const response = await axiosClient.post('/roles', payload);
            return response;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['roles'] });
        }
    });
};

export const useUpdateRole = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ key, payload }: { key: string; payload: any }) => {
            const response = await axiosClient.put(`/roles/${key}`, payload);
            return response;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['roles'] });
        }
    });
};

export const useDeleteRole = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (key: string) => {
            const response = await axiosClient.delete(`/roles/${key}`);
            return response;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['roles'] });
        }
    });
};
