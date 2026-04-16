import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axiosClient from '../api/axiosClient';
import type { Brand, BrandFormData } from '../types/brand';

export const useBrands = () => {
    return useQuery<Brand[]>({
        queryKey: ['brands'],
        queryFn: async () => {
            const res = await axiosClient.get('/brands');
            const data = (res as any).data || res;
            return data;
        },
        staleTime: 5 * 60 * 1000,
    });
};

export const useCreateBrand = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (payload: BrandFormData) => {
            const res = await axiosClient.post('/brands', payload);
            return (res as any).data || res;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['brands'] });
        },
    });
};

export const useUpdateBrand = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ id, payload }: { id: string; payload: BrandFormData }) => {
            const res = await axiosClient.put(`/brands/${id}`, payload);
            return (res as any).data || res;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['brands'] });
        },
    });
};

export const useDeleteBrand = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (id: string) => {
            const res = await axiosClient.delete(`/brands/${id}`);
            return (res as any).data || res;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['brands'] });
        },
    });
};
