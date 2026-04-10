import { useState, useEffect, useCallback, useMemo } from 'react';
import axiosClient from '../api/axiosClient';
import type { ApiResponse } from '../types/device';

interface UseOptimizedSearchArgs<T> {
    endpoint: string;
    threshold?: number;
    initialLimit?: number;
    filterFn: (item: T, query: string) => boolean;
    onFetchError?: (err: any) => void;
}

/**
 * A hybrid search hook that handles both small and large datasets.
 * - If data length < threshold: Performs instant local searching.
 * - If data length >= threshold: Performs server-side searching.
 */
export function useOptimizedSearch<T extends Record<string, any>>({
    endpoint,
    threshold = 2000,
    initialLimit = 10000,
    filterFn,
    onFetchError
}: UseOptimizedSearchArgs<T>) {
    const [allData, setAllData] = useState<T[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [isServerMode, setIsServerMode] = useState(false);
    const [serverResults, setServerResults] = useState<T[]>([]);

    const fetchData = useCallback(async (query: string = '') => {
        setLoading(true);
        try {
            const params: Record<string, any> = { limit: initialLimit };
            if (query) params.search = query;

            const response = await axiosClient.get<ApiResponse<T[]>>(endpoint, { params });
            const api = response as unknown as ApiResponse<T[]>;
            
            if (api.success && Array.isArray(api.data)) {
                if (!query) {
                    setAllData(api.data);
                    // If the initial full fetch yields a huge dataset, we switch to server mode for future searches.
                    if (api.data.length >= threshold) {
                        setIsServerMode(true);
                    }
                } else {
                    setServerResults(api.data);
                }
            }
        } catch (err) {
            if (onFetchError) onFetchError(err);
        } finally {
            setLoading(false);
        }
    }, [endpoint, initialLimit, threshold, onFetchError]);

    // Initial fetch
    useEffect(() => {
        void fetchData();
    }, [fetchData]);

    // Handle local filtering or server fetching based on mode
    const filteredResults = useMemo(() => {
        if (isServerMode) return serverResults;
        
        const q = searchQuery.trim().toLowerCase();
        if (!q) return allData;
        
        return allData.filter(item => filterFn(item, q));
    }, [allData, searchQuery, isServerMode, serverResults, filterFn]);

    // Triggers server-side search if in server mode
    useEffect(() => {
        if (!isServerMode) return;
        
        const timeout = setTimeout(() => {
            void fetchData(searchQuery);
        }, 400); // Debounce for server mode

        return () => clearTimeout(timeout);
    }, [searchQuery, isServerMode, fetchData]);

    return {
        results: filteredResults,
        loading,
        searchQuery,
        setSearchQuery,
        isServerMode,
        refresh: fetchData
    };
}
