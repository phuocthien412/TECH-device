import React from 'react';
import { useTranslation } from 'react-i18next';
import ImageUploader from '../../../../components/common/ImageUploader';
import RequiredLabel from '../../../../components/common/RequiredLabel';

import type { Category, CategoryFormData } from '../../../../types/category';

interface CategoryFormModalProps {
    visible: boolean;
    editingCategory: Category | null;
    formValues: CategoryFormData;
    setFormValues: React.Dispatch<React.SetStateAction<CategoryFormData>>;
    onClose: () => void;
    onSubmit: (e: React.FormEvent) => void;
    parentOptions: (Category & { level: number })[];
    selectedImageFile: File | null;
    setSelectedImageFile: (file: File | null) => void;
    slugTouched: boolean;
    setSlugTouched: (touched: boolean) => void;
    buildSlug: (str: string) => string;
}

export const CategoryFormModal: React.FC<CategoryFormModalProps> = ({
    visible,
    editingCategory,
    formValues,
    setFormValues,
    onClose,
    onSubmit,
    parentOptions,
    selectedImageFile,
    setSelectedImageFile,
    slugTouched,
    setSlugTouched,
    buildSlug,
}) => {
    const { t } = useTranslation();

    if (!visible) return null;

    return (
        <div className="ui-modal-backdrop" role="dialog" aria-modal="true">
            <div className="ui-modal category-manager-modal">
                <div className="ui-modal-header">
                    <h3 className="ui-modal-title">
                        {editingCategory ? t('cmp.category_manager.edit_category') : t('cmp.category_manager.new_category')}
                    </h3>
                    <button type="button" className="ui-modal-close" onClick={onClose}>
                        ×
                    </button>
                </div>
                <form onSubmit={onSubmit}>
                    <div className="ui-modal-body">
                        <div className="category-manager-form">
                            <label className="category-manager-field">
                                <span className="category-manager-label">{t('cmp.category_manager.parent_category')}</span>
                                <select
                                    className="category-manager-input"
                                    value={formValues.parent_id ?? ''}
                                    onChange={(event) =>
                                        setFormValues((prev) => ({
                                            ...prev,
                                            parent_id: event.target.value || undefined,
                                        }))
                                    }
                                >
                                    <option value="">{t('cmp.category_manager.root_category')}</option>
                                    {parentOptions.map((option) => (
                                        <option key={option._id} value={option._id}>
                                            {'—'.repeat(option.level)} {option.name}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label className="category-manager-field">
                                <span className="category-manager-label">
                                    <RequiredLabel label={t('common.name')} />
                                </span>
                                <input
                                    className="category-manager-input"
                                    value={formValues.name}
                                    onChange={(event) => {
                                        const value = event.target.value;
                                        setFormValues((prev) => ({
                                            ...prev,
                                            name: value,
                                            slug: !editingCategory && !slugTouched ? buildSlug(value) : prev.slug,
                                        }));
                                    }}
                                    required
                                />
                            </label>

                            <label className="category-manager-field">
                                <span className="category-manager-label">
                                    <RequiredLabel label={t('common.slug')} />
                                </span>
                                <input
                                    className="category-manager-input"
                                    value={formValues.slug}
                                    onChange={(event) => {
                                        setSlugTouched(true);
                                        setFormValues((prev) => ({ ...prev, slug: event.target.value }));
                                    }}
                                    required
                                />
                            </label>

                            <div className="category-manager-field">
                                <ImageUploader
                                    title={t('cmp.device_list.image')}
                                    value={selectedImageFile ? [selectedImageFile] : (formValues.image ? [formValues.image] : [])}
                                    onChange={(imgs) => {
                                        const img = imgs[0];
                                        if (img instanceof File) {
                                            setSelectedImageFile(img);
                                        } else {
                                            setSelectedImageFile(null);
                                            setFormValues((prev) => ({ ...prev, image: (img as string) || '' }));
                                        }
                                    }}
                                    maxCount={1}
                                    variant="avatar"
                                />
                            </div>

                            <label className="category-manager-field category-manager-switch">
                                <span className="category-manager-label">{t('common.status')}</span>
                                <span className="ui-switch">
                                    <input
                                        type="checkbox"
                                        checked={formValues.is_active}
                                        onChange={(event) =>
                                            setFormValues((prev) => ({
                                                ...prev,
                                                is_active: event.target.checked,
                                            }))
                                        }
                                    />
                                    <span className="ui-switch-slider" />
                                </span>
                            </label>
                        </div>
                    </div>
                    <div className="ui-modal-footer">
                        <button type="button" className="ui-button" onClick={onClose}>
                            {t('common.cancel', 'Cancel')}
                        </button>
                        <button type="submit" className="ui-button ui-button-primary">
                            {editingCategory ? t('common.save', 'Save') : t('common.create', 'Create')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
