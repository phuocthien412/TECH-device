import React from 'react';
import { RefreshCw, Smartphone } from 'lucide-react';
import type { TFunction } from 'i18next';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import SearchInput from '../../../components/common/SearchInput';
import CmpSmartImport from '../cmp_SmartImport';

type CmpDeviceListCardProps = {
    isMobile: boolean;
    selectedCount: number;
    t: TFunction;
    searchValue: string;
    onSearch: (value: string) => void;
    onRefresh: () => void;
    onImportSuccess: () => void;
    onCompare: () => void;
    children: React.ReactNode;
};

const CmpDeviceListCard: React.FC<CmpDeviceListCardProps> = ({
    isMobile,
    selectedCount,
    t,
    searchValue,
    onSearch,
    onRefresh,
    onImportSuccess,
    onCompare,
    children,
}) => {
    return (
        <Card
            title={
                isMobile ? (
                    <div className="cmp-device-list-header-mobile">
                        <div className="cmp-device-list-title-section">
                            <div className="cmp-device-list-icon">
                                <Smartphone size={20} />
                            </div>
                            <div className="cmp-device-list-title-text">
                                <h2>{t('cmp.device_list.cmp_title')}</h2>
                                <p>{t('cmp.device_list.cmp_subtitle')}</p>
                            </div>
                        </div>

                        <div className="cmp-device-list-buttons-mobile">
                            {selectedCount >= 2 && (
                                <Button
                                    variant="primary"
                                    onClick={onCompare}
                                    className="cmp-device-list-compare-btn-mobile"
                                >
                                    {t('cmp.device_list.compare_btn')} ({selectedCount})
                                </Button>
                            )}
                            <div className="cmp-device-list-search-mobile">
                                <SearchInput
                                    value={searchValue}
                                    onChange={onSearch}
                                    placeholder={t('cmp.device_list.search_placeholder_simple')}
                                    size="middle"
                                />
                            </div>
                            <Button
                                variant="outline"
                                icon={<RefreshCw size={16} />}
                                onClick={onRefresh}
                            />
                            <CmpSmartImport onSuccess={onImportSuccess} />
                        </div>
                    </div>
                ) : (
                    <div className="cmp-device-list-header-desktop">
                        <div className="cmp-device-list-icon">
                            <Smartphone size={20} />
                        </div>
                        <div className="cmp-device-list-title-text">
                            <h2>{t('cmp.device_list.cmp_title')}</h2>
                            <p>{t('cmp.device_list.cmp_subtitle')}</p>
                        </div>
                    </div>
                )
            }
            extra={
                !isMobile ? (
                    <div className="cmp-device-list-buttons-desktop">
                        {selectedCount >= 2 && (
                            <Button variant="primary" onClick={onCompare}>
                                {t('cmp.device_list.compare_btn')} ({selectedCount})
                            </Button>
                        )}
                        <div className="cmp-device-list-search-desktop">
                            <SearchInput
                                value={searchValue}
                                onChange={onSearch}
                                placeholder={t('cmp.device_list.search_placeholder_simple')}
                                size="middle"
                            />
                        </div>
                        <Button
                            variant="outline"
                            icon={<RefreshCw size={16} />}
                            onClick={onRefresh}
                        />
                        <CmpSmartImport onSuccess={onImportSuccess} />
                    </div>
                ) : undefined
            }
        >
            {children}
        </Card>
    );
};

export default CmpDeviceListCard;
