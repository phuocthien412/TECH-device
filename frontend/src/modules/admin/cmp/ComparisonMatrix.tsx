// src/modules/cmp/ComparisonMatrix.tsx
// Version: 2.0 - Refactored to use SharedComparisonMatrix component
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import axiosClient from '../../../api/axiosClient';
import { useNotify } from '../../../hooks/useNotify';
import type { ComparisonData } from '../../../types/cmp';
import SharedComparisonMatrix from '../../../components/comparison/SharedComparisonMatrix';
import Spinner from '../../../components/ui/Spinner';

import '../../../styles/client/client-comparison/client-comparison.css';
import '../../../styles/admin/cmp/comparison/cmp-comparison.css';

import type { ApiResponse } from '../../../types/device';

const ComparisonMatrix: React.FC = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const [matrixData, setMatrixData] = useState<ComparisonData | null>(null);
    const [loading, setLoading] = useState(false);
    const [showDifferentOnly, setShowDifferentOnly] = useState(false);
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    const { notify } = useNotify();
    const { t } = useTranslation();
    const hasInitialized = useRef(false);

    // Detect mobile/desktop
    useEffect(() => {
        const handleResize = () => {
            setIsMobile(window.innerWidth < 768);
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const fetchComparison = useCallback(async (ids: string[]) => {
        try {
            setLoading(true);
            const response = await axiosClient.post<ApiResponse<ComparisonData>>('/cmp/compare', { device_ids: ids });
            setMatrixData(response.data);
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : 'Comparison failed';
            notify('error', t('common.error'), errorMessage);
        } finally {
            setLoading(false);
        }
    }, [notify, t]);

    useEffect(() => {
        if (hasInitialized.current) return;

        const ids = searchParams.get('ids');
        if (ids) {
            hasInitialized.current = true;
            // Only take first 4 ids
            const idList = ids.split(',');
            if (idList.length > 4) {
                notify('warning', t('common.warning'), t('cmp.device_list.max_compare_limit'));
            }
            fetchComparison(idList.slice(0, 4));
        }
    }, [searchParams, fetchComparison, notify, t]);

    if (loading && !matrixData) {
        return (
            <div className="comparison-matrix-loading">
                <Spinner size={32} />
            </div>
        );
    }

    return (
        <SharedComparisonMatrix
            comparisonData={matrixData}
            loading={loading}
            showDifferentOnly={showDifferentOnly}
            onToggleDifferentOnly={setShowDifferentOnly}
            onBack={() => navigate('/admin/cmp/devices')}
            isMobile={isMobile}
            showActions={false} // Admin view doesn't need add/remove/clear actions
        />
    );
};

export default ComparisonMatrix;
