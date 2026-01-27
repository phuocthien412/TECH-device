// src/modules/cmp/ComparisonMatrix.tsx
// Version: 1.4 - Refactored to remove Antd dependencies
import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import type { ComparisonDevice, ComparisonData, TableRowData } from '../../types/cmp';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Space from '../../components/ui/Space';
import Switch from '../../components/ui/Switch';
import Tag from '../../components/ui/Tag';
import Spinner from '../../components/ui/Spinner';
import Empty from '../../components/ui/Empty';

import '../../styles/client-comparison.css';
import '../../styles/cmp-comparison.css';

const ComparisonMatrix: React.FC = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const [matrixData, setMatrixData] = useState<ComparisonData | null>(null);
    const [loading, setLoading] = useState(false);
    const [showDifferentOnly, setShowDifferentOnly] = useState(false);
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    const { notify } = useNotify();
    const { t } = useTranslation();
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
            const response = await axiosClient.post('/cmp/compare', { device_ids: ids });
            setMatrixData(response.data as ComparisonData);
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : 'Comparison failed';
            notify('error', t('common.error'), errorMessage);
        } finally {
            setLoading(false);
        }
    }, [notify, t]);

    useEffect(() => {
        const ids = searchParams.get('ids');
        if (ids) {
            // Only take first 4 ids
            const idList = ids.split(',');
            if (idList.length > 4) {
                notify('warning', t('common.warning'), t('cmp.device_list.max_compare_limit'));
            }
            fetchComparison(idList.slice(0, 4));
        }
    }, [searchParams, fetchComparison]);

    if (loading && !matrixData) {
        return (
            <div className="comparison-matrix-loading">
                <Spinner size={32} />
            </div>
        );
    }

    if (!matrixData) return <Empty description="No comparison data found" />;

    const devices = matrixData.devices;
    const matrix = matrixData.matrix;

    // Prepare data source
    const dataSource: TableRowData[] = Object.keys(matrix).map((key) => {
        const row: TableRowData = {
            key,
            feature: key.includes('.') ? key.split('.').pop() || key : key,
            isDifferent: false
        };

        const values: string[] = [];
        matrix[key].forEach((val: string, index: number) => {
            row[`device_${index}`] = val;
            values.push(val);
        });

        // Check if all values are the same
        const isDifferent = values.some(v => v !== values[0]);
        row.isDifferent = isDifferent;
        return row;
    });

    // Filter data based on settings
    const filteredData = dataSource.filter(row => {
        if (showDifferentOnly && !row.isDifferent) return false;
        return true;
    });

    return (
        <div className={`comparison-matrix-container ${isMobile ? 'mobile' : ''}`}>
            <Card
                title={
                    <Space size={isMobile ? 'small' : 'middle'}>
                        <Button
                            variant="ghost"
                            icon={<ArrowLeft size={18} />}
                            onClick={() => navigate('/admin/cmp/devices')}
                            size={isMobile ? 'small' : 'medium'}
                        />
                        <span className={`comparison-matrix-title ${isMobile ? 'mobile' : ''}`}>
                            {t('client.comparison.title')} - {devices.length} {t('client.shared.devices')}
                        </span>
                    </Space>
                }
                extra={
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        flexWrap: isMobile ? 'wrap' : 'nowrap',
                        justifyContent: 'flex-end',
                        width: isMobile ? '100%' : 'auto'
                    }}>
                        <div className="comparison-matrix-switch-wrapper" style={{ justifyContent: isMobile ? 'space-between' : 'flex-start', width: isMobile ? '100%' : 'auto' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <Switch
                                    checked={showDifferentOnly}
                                    onChange={setShowDifferentOnly}
                                />
                                {isMobile ? t('client.comparison.different_only') : (showDifferentOnly ? t('client.comparison.different_only') : t('client.comparison.all_features'))}
                            </span>
                        </div>
                    </div>
                }
            >
                {/* Custom HTML Table Structure to replace Antd Table */}
                <div className="comparison-table-wrapper">
                    <table className="comparison-table">
                        <thead>
                            <tr>
                                <th className="comparison-feature-column">
                                    <div className="comparison-feature-header">
                                        <span className="comparison-feature-title">{t('client.shared.feature')}</span>
                                        {!isMobile && (
                                            <span className="comparison-feature-count">
                                                ({filteredData.length} {t('client.comparison.total_features').toLowerCase()})
                                            </span>
                                        )}
                                    </div>
                                </th>
                                {devices.map((d: ComparisonDevice) => (
                                    <th key={d.id} className="comparison-device-column">
                                        <div className="client-comparison-device-header">
                                            <span className="client-comparison-device-name">
                                                {isMobile
                                                    ? (d.name.length > 15 ? `${d.name.substring(0, 15)}...` : d.name)
                                                    : (d.name.length > 20 ? `${d.name.substring(0, 20)}...` : d.name)
                                                }
                                            </span>
                                            <div className="client-comparison-device-meta">
                                                {d.brand && (
                                                    <Tag tone="blue" className="client-comparison-device-tag">
                                                        {d.brand}
                                                    </Tag>
                                                )}
                                                {d.category && (
                                                    <Tag tone="green" className="client-comparison-device-tag">
                                                        {d.category}
                                                    </Tag>
                                                )}
                                            </div>
                                        </div>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {filteredData.map((record) => (
                                <tr key={record.key} className={record.isDifferent ? 'comparison-different-row' : ''}>
                                    <td className="comparison-feature-column">
                                        <strong className="client-comparison-feature-cell">
                                            {record.feature}
                                        </strong>
                                    </td>
                                    {devices.map((_, index) => (
                                        <td key={index} className="comparison-value-column">
                                            <div
                                                className={`comparison-value-cell${record.isDifferent ? ' comparison-value-cell-diff' : ''}`}
                                            >
                                                {record[`device_${index}`] || '-'}
                                            </div>
                                        </td>
                                    ))}
                                </tr>
                            ))}
                            {filteredData.length === 0 && (
                                <tr>
                                    <td colSpan={devices.length + 1} className="comparison-matrix-empty-cell">
                                        <Empty description={t('client.shared.no_data')} />
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="client-comparison-footer-info">
                    <Space>
                        <span>
                            💡 {t('client.comparison.different_values_hint')}
                        </span>
                        <span>|</span>
                        <span>
                            {t('client.comparison.total_features')}: {filteredData.length}
                        </span>
                    </Space>
                </div>
            </Card>
        </div>
    );
};

export default ComparisonMatrix;
