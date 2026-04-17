import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, RefreshCw, Tag } from 'lucide-react';
import { useBrands, useCreateBrand, useUpdateBrand, useDeleteBrand } from '../../../hooks/useBrands';
import { useImageUpload } from '../../../hooks/useImageUpload';
import { useNotify } from '../../../hooks/useNotify';
import { useTranslation } from 'react-i18next';
import type { Brand, BrandFormData } from '../../../types/brand';
import { SimpleTable, type ColumnType } from '../../../components/common/SimpleTable';
import { useConfirmPopup } from '../../../components/common/ConfirmPopup';
import { usePermissions } from '../../../hooks/usePermissions';
import { useAppStore } from '../../../store/useAppStore';
import { formatDateOnly } from '../../../utils/timeZoneUtils';
import '../../../styles/common/table/simple-table.css';
import '../../../styles/admin/brand-manager/brand-manager.css';
import ImagePreviewModal from '../../../components/common/ImagePreviewModal';
import { BrandFormModal } from './components/BrandFormModal';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    return path.startsWith('http') ? path : `${FILE_BASE_URL}${path}`;
};

const buildSlug = (value: string) =>
    value
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9-]/g, '');

const useBreakpoints = () => {
    const [state, setState] = useState({ sm: false, md: false });
    useEffect(() => {
        const smQuery = window.matchMedia('(min-width: 576px)');
        const mdQuery = window.matchMedia('(min-width: 768px)');
        const update = () => setState({ sm: smQuery.matches, md: mdQuery.matches });
        update();
        smQuery.addEventListener?.('change', update);
        mdQuery.addEventListener?.('change', update);
        return () => {
            smQuery.removeEventListener?.('change', update);
            mdQuery.removeEventListener?.('change', update);
        };
    }, []);
    return state;
};

const BrandManager: React.FC = () => {
    const { data: brandsData, isLoading: loadingBrands, refetch } = useBrands();
    const brands = Array.isArray(brandsData) ? brandsData : ((brandsData as any)?.data || []);
    
    const createBrand = useCreateBrand();
    const updateBrand = useUpdateBrand();
    const deleteBrand = useDeleteBrand();
    const { uploadImage } = useImageUpload();

    const [modalVisible, setModalVisible] = useState(false);
    const [editingBrand, setEditingBrand] = useState<Brand | null>(null);
    const pagination = { pageSize: 10 };
    const [formValues, setFormValues] = useState<BrandFormData>({
        name: '',
        slug: '',
        logo: '',
        is_active: true,
    });
    const [slugTouched, setSlugTouched] = useState(false);
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [selectedLogoFile, setSelectedLogoFile] = useState<File | null>(null);


    const { notify, contextHolder } = useNotify();
    const { t } = useTranslation();
    const { confirm, confirmDelete } = useConfirmPopup();
    const { user } = useAppStore();
    const { hasPermission } = usePermissions(user?.role || null);

    const handleSave = async (values: BrandFormData) => {
        try {
            let logoUrl = values.logo;
            if (selectedLogoFile) {
                const uploadedPath = await uploadImage(selectedLogoFile, 'cmp/brand');
                if (uploadedPath) {
                    logoUrl = uploadedPath;
                }
            }
            const payload = { ...values, logo: logoUrl };

            if (editingBrand) {
                await updateBrand.mutateAsync({ id: editingBrand._id, payload });
                notify('success', t('common.success'), t('cmp.brand_manager.update_success'));
            } else {
                await createBrand.mutateAsync(payload);
                notify('success', t('common.success'), t('cmp.brand_manager.create_success'));
            }
            setModalVisible(false);
            setEditingBrand(null);
            setFormValues({ name: '', slug: '', logo: '', is_active: true });
            setSelectedLogoFile(null);
            setSlugTouched(false);
        } catch (error: any) {
            notify('error', t('common.error'), error.response?.data?.detail || error.message || t('cmp.brand_manager.save_error'));
        }
    };

    const handleDelete = useCallback(async (id: string) => {
        try {
            await deleteBrand.mutateAsync(id);
            notify('success', t('common.success'), t('cmp.brand_manager.delete_success'));
        } catch (error: any) {
            notify('error', t('common.error'), error.response?.data?.detail || error.message || t('cmp.brand_manager.delete_error'));
        }
    }, [notify, t, deleteBrand]);

    const openModal = useCallback((brand?: Brand) => {
        setEditingBrand(brand || null);
        if (brand) {
            setFormValues({
                name: brand.name,
                slug: brand.slug,
                logo: brand.logo ?? '',
                is_active: brand.is_active,
            });
            setSlugTouched(true);
        } else {
            setFormValues({ name: '', slug: '', logo: '', is_active: true });
            setSelectedLogoFile(null);
            setSlugTouched(false);
        }
        setModalVisible(true);
    }, []);

    const handleCloseModal = () => {
        confirm({
            title: t('common.cancel', 'Cancel'),
            content: t('cmp.brand_manager.cancel_confirm', 'Are you sure you want to cancel? All changes will be lost.'),
            okType: 'danger',
            onConfirm: () => {
                setModalVisible(false);
                setEditingBrand(null);
                setFormValues({ name: '', slug: '', logo: '', is_active: true });
                setSelectedLogoFile(null);
                setSlugTouched(false);
            },
        });
    };

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!formValues.name.trim() || !formValues.slug.trim()) {
            notify('error', t('common.error'), t('cmp.brand_manager.save_error'));
            return;
        }
        const title = editingBrand ? t('cmp.brand_manager.edit_brand') : t('cmp.brand_manager.new_brand');
        const content = editingBrand 
            ? t('cmp.brand_manager.update_confirm', 'Confirm update this brand?') 
            : t('cmp.brand_manager.create_confirm', 'Confirm create new brand?');
        confirm({
            title,
            content,
            onConfirm: () => handleSave(formValues),
        });
    };



    const screens = useBreakpoints();
    const isMobile = !screens.md;

    const columns = useMemo<ColumnType<Brand>[]>(() => {
        const baseColumns: ColumnType<Brand>[] = [
            {
                title: t('cmp.device_list.image'),
                key: 'logo',
                width: isMobile ? 60 : undefined,
                render: (_value, brand) => (
                    brand.logo ? (
                        <img
                            src={getImageUrl(brand.logo)}
                            alt={brand.name}
                            className="brand-manager-logo"
                            onClick={() => setPreviewImage(getImageUrl(brand.logo))}
                        />
                    ) : (
                        <span className={`ui-tag ui-tag-neutral${isMobile ? ' brand-manager-tag-sm' : ''}`}>
                            {t('cmp.device_list.no_image')}
                        </span>
                    )
                )
            },
            {
                title: t('common.name'),
                key: 'name',
                dataIndex: 'name',
                width: isMobile ? '40%' : undefined,
            }
        ];

        if (!isMobile) {
            baseColumns.push({
                title: 'ID',
                key: '_id',
                render: (_value, brand) => (
                    <span className="brand-manager-id" title={brand._id}>
                        {brand._id.substring(brand._id.length - 6)}
                    </span>
                )
            });

            // Temporarily hide slug column
            // baseColumns.push({
            //     title: t('common.slug'),
            //     key: 'slug',
            //     dataIndex: 'slug'
            // });
        }

        baseColumns.push({
            title: t('common.status'),
            key: 'is_active',
            render: (_value, brand) => (
                <span className={`ui-tag ${brand.is_active ? 'ui-tag-green' : 'ui-tag-red'}`}>
                    {brand.is_active ? t('common.active') : t('common.inactive')}
                </span>
            )
        });

        if (!isMobile) {
            baseColumns.push(
                {
                    title: t('cmp.device_list.created_at'),
                    key: 'created_at',
                    render: (_value, brand) => (
                        brand.created_at ? formatDateOnly(brand.created_at) : '-'
                    )
                },
                {
                    title: t('cmp.device_list.updated_at'),
                    key: 'updated_at',
                    render: (_value, brand) => (
                        brand.updated_at ? formatDateOnly(brand.updated_at) : '-'
                    )
                }
            );
        }

        baseColumns.push({
            title: t('cmp.device_list.actions'),
            key: 'actions',
            render: (_value, brand) => (
                <div className="brand-manager-actions">
                    {hasPermission('brands.edit') && (
                        <button
                            type="button"
                            className="ui-button ui-button-ghost"
                            onClick={() => openModal(brand)}
                            title={t('common.edit', 'Edit')}
                        >
                            <Pencil size={16} />
                        </button>
                    )}
                    {hasPermission('brands.delete') && (
                        <button
                            type="button"
                            className="ui-button ui-button-ghost ui-button-danger"
                            onClick={() => {
                                confirmDelete({
                                    title: t('common.confirm_delete'),
                                    content: t('common.confirm_delete_content', { name: brand.name || t('common.brand') }),
                                    onConfirm: () => handleDelete(brand._id),
                                });
                            }}
                            title={t('common.delete', 'Delete')}
                        >
                            <Trash2 size={16} />
                        </button>
                    )}
                </div>
            )
        });

        return baseColumns;
    }, [confirmDelete, handleDelete, openModal, t, isMobile, hasPermission]);

    return (
        <div className="brand-manager-page">
            {contextHolder}
            <div className="ui-card">
                <div className="ui-card-header">
                    <div className="brand-manager-title-wrapper">
                        <div className="brand-manager-title-icon">
                            <Tag size={18} />
                        </div>
                        <div>
                            <h2>{t('cmp.brand_manager.title')}</h2>
                            <p>{t('cmp.brand_manager.title', 'Manage product brands')}</p>
                        </div>
                    </div>
                    <div className="ui-card-extra">
                        <button
                            type="button"
                            className="ui-button ui-button-outline"
                            onClick={() => refetch()}
                        >
                            <RefreshCw size={16} />
                            {t('admin.user_list.reload', 'Reload')}
                        </button>
                        {hasPermission('brands.create') && (
                            <button
                                type="button"
                                className="ui-button ui-button-primary"
                                onClick={() => openModal()}
                            >
                                <Plus size={16} />
                                {t('cmp.brand_manager.add_brand')}
                            </button>
                        )}
                    </div>
                </div>

                <SimpleTable
                    columns={columns}
                    dataSource={brands}
                    loading={loadingBrands}
                    rowKey="_id"
                    pagination={{ pageSize: pagination.pageSize }}
                    emptyText={t('common.no_data', 'No data')}
                />
            </div>

            <BrandFormModal
                visible={modalVisible}
                editingBrand={editingBrand}
                formValues={formValues}
                setFormValues={setFormValues}
                onClose={handleCloseModal}
                onSubmit={handleSubmit}
                selectedLogoFile={selectedLogoFile}
                setSelectedLogoFile={setSelectedLogoFile}
                slugTouched={slugTouched}
                setSlugTouched={setSlugTouched}
                buildSlug={buildSlug}
            />

            <ImagePreviewModal
                visible={!!previewImage}
                src={previewImage}
                onClose={() => setPreviewImage(null)}
            />
        </div>
    );
};

export default BrandManager;
