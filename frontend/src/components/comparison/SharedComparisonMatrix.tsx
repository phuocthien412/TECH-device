import React, { useMemo } from 'react';
import { ArrowLeft, Trash2, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import type { ComparisonDevice, ComparisonData, RowData } from '../../types/cmp';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Switch from '../ui/Switch';
import Tag from '../ui/Tag';
import Spinner from '../ui/Spinner';
import Empty from '../ui/Empty';
import Space from '../ui/Space';

import '../../styles/client/client-comparison/client-comparison.css';
import '../../styles/admin/cmp/comparison/cmp-comparison.css';

interface SharedComparisonMatrixProps {
    comparisonData: ComparisonData | null;
    loading?: boolean;
    showDifferentOnly: boolean;
    onToggleDifferentOnly: (value: boolean) => void;
    onBack: () => void;
    onRemoveDevice?: (id: string) => void;
    onAddDevice?: () => void;
    onClearAll?: () => void;
    canAddMore?: boolean;
    isMobile?: boolean;
    showActions?: boolean; // Show add/remove/clear buttons
}

const SharedComparisonMatrix: React.FC<SharedComparisonMatrixProps> = ({
    comparisonData,
    loading = false,
    showDifferentOnly,
    onToggleDifferentOnly,
    onBack,
    onRemoveDevice,
    onAddDevice,
    onClearAll,
    canAddMore = true,
    isMobile = false,
    showActions = true
}) => {
    const { t } = useTranslation();

    const matrixDataSource = useMemo(() => {
        if (!comparisonData?.matrix) return [];
        const { matrix } = comparisonData;
        const rows: RowData[] = Object.entries(matrix).map(([feature, values]) => {
            // Smart label extraction: preserve 802.x standards by not splitting them
            let displayFeature = feature;
            if (feature.includes('.')) {
                const parts = feature.split('.');
                const index802 = parts.findIndex(p => p.startsWith('802'));
                if (index802 !== -1) {
                    displayFeature = parts.slice(index802).join('.');
                } else {
                    displayFeature = parts.pop() || feature;
                }
            }

            const row: RowData = {
                feature: displayFeature,
                originalKey: feature,
                key: feature,
                isDifferent: false
            };
            const featureValues: string[] = [];
            values.forEach((val: string, index: number) => {
                row[`device_${index}`] = val;
                featureValues.push(val);
            });
            row.isDifferent = featureValues.some(v => v !== featureValues[0]);
            return row;
        });
        return rows.filter(row => !showDifferentOnly || row.isDifferent);
    }, [comparisonData, showDifferentOnly]);

    const displayDevices = comparisonData?.devices || [];

    return (
        <div className={`client-comparison-root ${isMobile ? 'mobile' : ''}`}>
            <Card
                className="client-comparison-card client-comparison-matrix-card"
                title={
                    <div className="client-comparison-card-title">
                        <Button
                            variant="ghost"
                            icon={<ArrowLeft size={18} />}
                            onClick={onBack}
                            size={isMobile ? 'small' : 'medium'}
                            className="client-comparison-back-btn"
                        />
                        <span className="client-comparison-card-title-text">
                            {t('client.comparison.title')} - {displayDevices.length} {t('client.shared.devices')}
                        </span>
                    </div>
                }
                extra={
                    <div className="client-comparison-card-extra-vertical">
                        <div className="client-comparison-controls-row">
                            <label className="client-comparison-switch-label">
                                <Switch
                                    checked={showDifferentOnly}
                                    onChange={onToggleDifferentOnly}
                                />
                                <span style={{ marginLeft: 8 }}>
                                    {isMobile ? t('client.comparison.diff') : (showDifferentOnly ? t('client.comparison.different_only') : t('client.comparison.all_features'))}
                                </span>
                            </label>
                        </div>

                        {showActions && (
                            <div className="client-comparison-actions-column">
                                {onAddDevice && (
                                    <Button
                                        variant="primary"
                                        icon={<Plus size={16} />}
                                        onClick={onAddDevice}
                                        size="medium"
                                        disabled={!canAddMore}
                                        className="full-width-btn"
                                    >
                                        {t('client.comparison.add_device')}
                                    </Button>
                                )}

                                {onClearAll && (
                                    <Button
                                        variant="danger"
                                        onClick={onClearAll}
                                        size="medium"
                                        icon={<Trash2 size={16} />}
                                        className="full-width-btn"
                                    >
                                        {t('client.comparison.clear')}
                                    </Button>
                                )}
                            </div>
                        )}
                    </div>
                }
            >
                {
                    loading ? (
                        <div className="client-comparison-empty" >
                            <Spinner />
                        </div>
                    ) : displayDevices.length === 0 ? (
                        <div className="client-comparison-empty">
                            <Empty description={t('client.comparison.empty_description')} />
                            {onAddDevice && (
                                <Button variant="primary" onClick={onAddDevice}>
                                    {t('client.shared.add_to_compare')}
                                </Button>
                            )}
                        </div>
                    ) : (
                        <div className="comparison-table-wrapper">
                            <table className="comparison-table">
                                <thead>
                                    <tr>
                                        <th className="comparison-feature-column">
                                            <div className="comparison-feature-header">
                                                <span className="comparison-feature-title">{t('client.shared.feature')}</span>
                                                <span className="comparison-feature-count">
                                                    ({matrixDataSource.length} {t('client.comparison.total_features').toLowerCase()})
                                                </span>
                                            </div>
                                        </th>
                                        {displayDevices.map((d: ComparisonDevice) => (
                                            <th key={d.id} className="comparison-device-column">
                                                <div className="client-comparison-device-header">
                                                    {showActions && onRemoveDevice && (
                                                        <Button
                                                            variant="ghost"
                                                            size="small"
                                                            icon={<Trash2 size={14} />}
                                                            onClick={() => onRemoveDevice(d.id)}
                                                            aria-disabled={displayDevices.length <= 2}
                                                            title={displayDevices.length <= 2 ? t('client.comparison.min_devices_warning') : t('client.shared.remove_from_compare')}
                                                            className="client-comparison-device-remove"
                                                        />
                                                    )}
                                                    <span className="client-comparison-device-name" title={d.name}>
                                                        {d.name}
                                                    </span>
                                                    <div className="client-comparison-device-meta">
                                                        {d.brand && <Tag tone="blue" className="client-comparison-device-tag">{d.brand}</Tag>}
                                                        {d.category && <Tag tone="green" className="client-comparison-device-tag">{d.category}</Tag>}
                                                    </div>
                                                </div>
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {matrixDataSource.map(row => (
                                        <tr key={row.key} className={row.isDifferent ? 'comparison-different-row' : ''}>
                                            <td className="comparison-feature-column">
                                                <strong>{row.feature}</strong>
                                            </td>
                                            {displayDevices.map((_, index) => (
                                                <td key={index} className="comparison-value-column">
                                                    <div className={`comparison-value-cell${row.isDifferent ? ' comparison-value-cell-diff' : ''}`}>
                                                        {row[`device_${index}`] || '-'}
                                                    </div>
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                    {matrixDataSource.length === 0 && (
                                        <tr>
                                            <td colSpan={displayDevices.length + 1} className="comparison-matrix-empty-cell">
                                                <Empty description={t('client.shared.no_data')} />
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )
                }

                {
                    !loading && displayDevices.length > 0 && (
                        <div className="client-comparison-footer">
                            <Space>
                                <span>
                                    💡 {t('client.comparison.different_values_hint')}
                                </span>
                                <span>|</span>
                                <span>
                                    {t('client.comparison.total_features')}: {matrixDataSource.length}
                                </span>
                            </Space>
                        </div>
                    )
                }
            </Card >
        </div >
    );
};

export default SharedComparisonMatrix;
