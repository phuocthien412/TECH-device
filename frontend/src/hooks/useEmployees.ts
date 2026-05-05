import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import axiosClient from '../api/axiosClient';
import type { Employee, EmployeeCreate, EmployeeUpdate } from '../types/employee';
import { useAppStore } from '../store/useAppStore';
import type { ApiResponse } from '../types/device';

export const useEmployees = () => {
    const queryClient = useQueryClient();
    const currentUser = useAppStore(state => state.user);
    const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

    const query = useQuery({
        queryKey: ['employees'],
        queryFn: async () => {
            const response = await axiosClient.get<ApiResponse<Employee[]>>('/employees');
            const currentEmail = currentUser?.email;
            return (response.data ?? []).filter((emp) => {
                // Exclude own account
                if (currentEmail && emp.email === currentEmail) return false;
                // Exclude admin-role accounts (already filtered by backend for non-admin users,
                // but kept here as extra safety layer)
                if (emp.role === 'admin') return false;
                return true;
            });
        },
        staleTime: 30 * 1000, // 30 seconds
    });

    // Handle SSE Stream internally in the hook
    useEffect(() => {
        const streamUrl = `${FILE_BASE_URL || ''}/api/v1/employees/stream`;
        const source = new EventSource(streamUrl, { withCredentials: true });

        source.addEventListener('employees', (event) => {
            const messageEvent = event as MessageEvent<string>;
            if (!messageEvent.data) return;

            try {
                const payload = JSON.parse(messageEvent.data) as { employees?: Employee[] };
                const currentEmail = currentUser?.email;
                const filtered = (payload.employees ?? []).filter((emp) => {
                    // Exclude own account
                    if (currentEmail && emp.email === currentEmail) return false;
                    // Exclude admin-role accounts
                    if (emp.role === 'admin') return false;
                    return true;
                });
                
                // Update React Query Cache directly
                queryClient.setQueryData(['employees'], filtered);
            } catch (error) {
                console.warn('Invalid employees stream payload', error);
            }
        });

        source.onerror = () => {
            // EventSource auto-reconnect is enabled by browser.
        };

        return () => {
            source.close();
        };
    }, [FILE_BASE_URL, currentUser?.email, queryClient]);

    return query;
};

export const useCreateEmployee = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (payload: EmployeeCreate) => {
            const response = await axiosClient.post('/employees', payload);
            return response;
        },
        onSuccess: () => {
            // Usually SSE handles list update, but good practice to invalidate
            queryClient.invalidateQueries({ queryKey: ['employees'] });
        }
    });
};

export const useUpdateEmployee = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ employeeCode, payload }: { employeeCode: string; payload: EmployeeUpdate }) => {
            const response = await axiosClient.put(`/employees/${employeeCode}`, payload);
            return response;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['employees'] });
        }
    });
};

export const useDeleteEmployee = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (employeeCode: string) => {
            const response = await axiosClient.delete(`/employees/${employeeCode}`);
            return response;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['employees'] });
        }
    });
};
