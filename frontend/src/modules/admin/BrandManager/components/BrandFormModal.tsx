import React from 'react';
import { useTranslation } from 'react-i18next';
import ImageUploader from '../../../../components/common/ImageUploader';
import RequiredLabel from '../../../../components/common/RequiredLabel';

import type { Brand, BrandFormData } from '../../../../types/brand';

interface BrandFormModalProps {
    visible: boolean;
    editingBrand: Brand | null;
    formValues: BrandFormData;
    setFormValues: React.Dispatch<React.SetStateAction<BrandFormData>>;
    onClose: () => void;
    onSubmit: (e: React.FormEvent) => void;
    selectedLogoFile: File | null;
    setSelectedLogoFile: (file: File | null) => void;
    slugTouched: boolean;
    setSlugTouched: (touched: boolean) => void;
    buildSlug: (str: string) => string;
}

export const BrandFormModal: React.FC<BrandFormModalProps> = ({
    visible,
    editingBrand,
    formValues,
    setFormValues,
    onClose,
    onSubmit,
    selectedLogoFile,
    setSelectedLogoFile,
    slugTouched,
    setSlugTouched,
    buildSlug,
}) => {
    const { t } = useTranslation();

    if (!visible) return null;

    return (
        <div className="ui-modal-backdrop" role="dialog" aria-modal="true">
            <div className="ui-modal brand-manager-modal">
                <div className="ui-modal-header">
                    <h3 className="ui-modal-title">
                        {editingBrand ? t('cmp.brand_manager.edit_brand') : t('cmp.brand_manager.new_brand')}
                    </h3>
                    <button type="button" className="ui-modal-close" onClick={onClose}>
                        ×
                    </button>
                </div>
                <form onSubmit={onSubmit}>
                    <div className="ui-modal-body">
                        <div className="brand-manager-form">
                            <label className="brand-manager-field">
                                <span className="brand-manager-label">
                                    <RequiredLabel label={t('common.name')} />
                                </span>
                                <input
                                    className="brand-manager-input"
                                    value={formValues.name}
                                    onChange={(event) => {
                                        const value = event.target.value;
                                        setFormValues((prev) => ({
                                            ...prev,
                                            name: value,
                                            slug: !editingBrand && !slugTouched ? buildSlug(value) : prev.slug,
                                        }));
                                    }}
                                    required
                                />
                            </label>

                            <label className="brand-manager-field">
                                <span className="brand-manager-label">
                                    <RequiredLabel label={t('common.slug')} />
                                </span>
                                <input
                                    className="brand-manager-input"
                                    value={formValues.slug}
                                    onChange={(event) => {
                                        setSlugTouched(true);
                                        setFormValues((prev) => ({ ...prev, slug: event.target.value }));
                                    }}
                                    required
                                />
                            </label>

                            <label className="brand-manager-field brand-manager-switch">
                                <span className="brand-manager-label">{t('common.status')}</span>
                                <span className="ui-switch">
                                    <input
                                        type="checkbox"
                                        checked={formValues.is_active}
                                        onChange={(event) =>
                                            setFormValues((prev) => ({ ...prev, is_active: event.target.checked }))
                                        }
                                    />
                                    <span className="ui-switch-slider" />
                                </span>
                            </label>

                            <div className="brand-manager-field">
                                <ImageUploader
                                    title={t('cmp.device_list.image')}
                                    value={selectedLogoFile ? [selectedLogoFile] : (formValues.logo ? [formValues.logo] : [])}
                                    onChange={(imgs) => {
                                        const img = imgs[0];
                                        if (img instanceof File) {
                                            setSelectedLogoFile(img);
                                        } else {
                                            setSelectedLogoFile(null);
                                            setFormValues((prev) => ({ ...prev, logo: (img as string) || '' }));
                                        }
                                    }}
                                    maxCount={1}
                                    variant="avatar"
                                />
                            </div>
                        </div>
                    </div>
                    <div className="ui-modal-footer">
                        <button type="button" className="ui-button" onClick={onClose}>
                            {t('common.cancel', 'Cancel')}
                        </button>
                        <button type="submit" className="ui-button ui-button-primary">
                            {editingBrand ? t('common.save', 'Save') : t('common.create', 'Create')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
