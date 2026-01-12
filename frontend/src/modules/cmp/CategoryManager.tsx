import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { Plus, Pencil, Trash2, RefreshCw, UploadCloud } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import { useTranslation } from 'react-i18next';
import type { Category, CategoryFormData, ApiResponse, UploadResponse, ApiError } from '../../types/category';
import RequiredLabel from '../../components/common/RequiredLabel';
import AppPagination from '../../components/common/AppPagination';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import '../../styles/simple-table.css';
import '../../styles/category-manager.css';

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

const buildTree = (items: Category[], parentId: string | null = null): Category[] => {
    return items
        .filter((item) => {
            if (parentId === null) {
                return !item.parent_id;
            }
            return item.parent_id === parentId;
        })
        .map((item) => ({
            ...item,
            children: buildTree(items, item._id),
        }));
};

type FlattenedCategory = Category & { level: number };

const flattenTree = (nodes: Category[], level = 0): FlattenedCategory[] => {
    return nodes.flatMap((node) => {
        const current: FlattenedCategory = { ...node, level };
        const children = node.children?.length ? flattenTree(node.children, level + 1) : [];
        return [current, ...children];
    });
};

const CategoryManager: React.FC = () => {
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [editingCategory, setEditingCategory] = useState<Category | null>(null);
    const [pagination, setPagination] = useState({ current: 1, pageSize: 10 });
    const [formValues, setFormValues] = useState<CategoryFormData>({
        name: '',
        slug: '',
        parent_id: undefined,
        image: '',
        is_active: true,
    });
    const [slugTouched, setSlugTouched] = useState(false);
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const { notify, contextHolder } = useNotify();
    const { t } = useTranslation();
    const { confirm, confirmDelete } = useConfirmPopup();

    const fetchCategories = useCallback(async () => {
        setLoading(true);
        try {
            const response = await axiosClient.get<ApiResponse<Category[]>>('/categories');
            const data = response as unknown as ApiResponse<Category[]>;
            if (data.data) {
                const tree = buildTree(data.data);
                setCategories(tree);
            }
        } catch {
            notify('error', t('common.error'), t('cmp.category_manager.fetch_error'));
        } finally {
            setLoading(false);
        }
    }, [notify, t]);

    useEffect(() => {
        fetchCategories();
    }, [fetchCategories]);

    const handleSave = async (values: CategoryFormData) => {
        try {
            if (editingCategory) {
                await axiosClient.put(`/categories/${editingCategory._id}`, values);
                notify('success', t('common.success'), t('cmp.category_manager.update_success'));
            } else {
                await axiosClient.post('/categories', values);
                notify('success', t('common.success'), t('cmp.category_manager.create_success'));
            }
            setModalVisible(false);
            setEditingCategory(null);
            setFormValues({ name: '', slug: '', parent_id: undefined, image: '', is_active: true });
            setSlugTouched(false);
            fetchCategories();
        } catch (error: unknown) {
            const apiError = error as ApiError;
            notify('error', t('common.error'), apiError.response?.data?.detail || t('cmp.category_manager.save_error'));
        }
    };

    const handleDelete = async (id: string) => {
        try {
            await axiosClient.delete(`/categories/${id}`);
            notify('success', t('common.success'), t('cmp.category_manager.delete_success'));
            fetchCategories();
        } catch (error: unknown) {
            const apiError = error as ApiError;
            notify('error', t('common.error'), apiError.response?.data?.detail || t('cmp.category_manager.delete_error'));
        }
    };

    const openModal = (category?: Category) => {
        setEditingCategory(category || null);
        if (category) {
            setFormValues({
                name: category.name,
                slug: category.slug,
                parent_id: category.parent_id,
                image: category.image ?? '',
                is_active: category.is_active,
            });
            setSlugTouched(true);
        } else {
            setFormValues({ name: '', slug: '', parent_id: undefined, image: '', is_active: true });
            setSlugTouched(false);
        }
        setModalVisible(true);
    };

    const handleCloseModal = () => {
        confirm({
            title: t('common.cancel', 'Cancel'),
            content: t('cmp.category_manager.cancel_confirm', 'Are you sure you want to cancel? All changes will be lost.'),
            okType: 'danger',
            onConfirm: () => {
                setModalVisible(false);
                setEditingCategory(null);
                setFormValues({ name: '', slug: '', parent_id: undefined, image: '', is_active: true });
                setSlugTouched(false);
            },
        });
    };

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!formValues.name.trim() || !formValues.slug.trim()) {
            notify('error', t('common.error'), t('cmp.category_manager.save_error'));
            return;
        }
        const title = editingCategory ? t('cmp.category_manager.edit_category') : t('cmp.category_manager.new_category');
        const content = editingCategory ? 'Confirm update this category?' : 'Confirm create new category?';
        confirm({
            title,
            content,
            onConfirm: () => handleSave(formValues),
        });
    };

    const handleImageUpload = async (file: File) => {
        setUploading(true);
        try {
            const formData = new FormData();
            formData.append('file', file);
            const response = await axiosClient.post<UploadResponse>('/uploads/images', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            const data = response as unknown as UploadResponse;
            const url = data.data?.url;
            if (url) {
                setFormValues((prev) => ({ ...prev, image: url }));
                notify('success', t('common.success'), t('cmp.device_detail.upload_success'));
            } else {
                notify('error', t('common.error'), t('cmp.device_detail.upload_failed'));
            }
        } catch {
            notify('error', t('common.error'), t('cmp.device_detail.upload_failed'));
        } finally {
            setUploading(false);
        }
    };

    const flattened = useMemo(() => flattenTree(categories), [categories]);
    const pagedCategories = useMemo(() => {
        const start = (pagination.current - 1) * pagination.pageSize;
        return flattened.slice(start, start + pagination.pageSize);
    }, [flattened, pagination.current, pagination.pageSize]);

    const parentOptions = useMemo(() => {
        return flattened.filter((cat) => cat._id !== editingCategory?._id);
    }, [editingCategory?._id, flattened]);

    return (
        <div className="category-manager-page">
            {contextHolder}
            <div className="ui-card">
                <div className="ui-card-header">
                    <div className="ui-card-title">{t('cmp.category_manager.title')}</div>
                    <div className="ui-card-extra">
                        <button type="button" className="ui-button ui-button-outline" onClick={fetchCategories}>
                            <RefreshCw size={16} />
                            {t('admin.user_list.reload', 'Reload')}
                        </button>
                        <button type="button" className="ui-button ui-button-primary" onClick={() => openModal()}>
                            <Plus size={16} />
                            {t('cmp.category_manager.add_category')}
                        </button>
                    </div>
                </div>

                <div className="simple-table-container category-manager-table">
                    <table className="simple-table">
                        <thead>
                            <tr>
                                <th>{t('common.name')}</th>
                                <th>{t('cmp.device_list.image')}</th>
                                <th>ID</th>
                                <th>{t('common.slug')}</th>
                                <th>{t('common.status')}</th>
                                <th>{t('cmp.device_list.created_at')}</th>
                                <th>{t('cmp.device_list.updated_at')}</th>
                                <th>{t('cmp.device_list.actions')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={8} className="simple-table-loading">
                                        Loading...
                                    </td>
                                </tr>
                            ) : pagedCategories.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="simple-table-empty">
                                        {t('common.no_data', 'No data')}
                                    </td>
                                </tr>
                            ) : (
                                pagedCategories.map((category) => (
                                    <tr key={category._id}>
                                        <td>
                                            <span
                                                className="category-manager-name"
                                                style={{ paddingLeft: `${category.level * 16}px` }}
                                            >
                                                {category.name}
                                            </span>
                                        </td>
                                        <td>
                                            {category.image ? (
                                                <img
                                                    src={getImageUrl(category.image)}
                                                    width={64}
                                                    height={64}
                                                    className="category-manager-image"
                                                    alt="Category"
                                                />
                                            ) : (
                                                <span className="ui-tag ui-tag-neutral">
                                                    {t('cmp.device_list.no_image')}
                                                </span>
                                            )}
                                        </td>
                                        <td>
                                            <span className="category-manager-id" title={category._id}>
                                                {category._id.substring(category._id.length - 6)}
                                            </span>
                                        </td>
                                        <td>{category.slug}</td>
                                        <td>
                                            <span
                                                className={`ui-tag ${category.is_active ? 'ui-tag-green' : 'ui-tag-red'}`}
                                            >
                                                {category.is_active ? t('common.active') : t('common.inactive')}
                                            </span>
                                        </td>
                                        <td>
                                            {category.created_at ? new Date(category.created_at).toLocaleDateString() : '-'}
                                        </td>
                                        <td>
                                            {category.updated_at ? new Date(category.updated_at).toLocaleDateString() : '-'}
                                        </td>
                                        <td>
                                            <div className="category-manager-actions">
                                                <button
                                                    type="button"
                                                    className="ui-button ui-button-ghost"
                                                    onClick={() => openModal(category)}
                                                    title={t('common.edit', 'Edit')}
                                                >
                                                    <Pencil size={16} />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="ui-button ui-button-ghost ui-button-danger"
                                                    onClick={() => {
                                                        confirmDelete({
                                                            title: t('common.confirm_delete'),
                                                            content: `This will delete ${category.name || 'this category'}.`,
                                                            onConfirm: () => handleDelete(category._id),
                                                        });
                                                    }}
                                                    title={t('common.delete', 'Delete')}
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <AppPagination
                    current={pagination.current}
                    pageSize={pagination.pageSize}
                    total={flattened.length}
                    onChange={(page, pageSize) => {
                        setPagination({
                            current: page,
                            pageSize: pageSize || pagination.pageSize,
                        });
                    }}
                    size="default"
                    align="right"
                />
            </div>

            {modalVisible && (
                <div className="ui-modal-backdrop" role="dialog" aria-modal="true">
                    <div className="ui-modal category-manager-modal">
                        <div className="ui-modal-header">
                            <h3 className="ui-modal-title">
                                {editingCategory ? t('cmp.category_manager.edit_category') : t('cmp.category_manager.new_category')}
                            </h3>
                            <button type="button" className="ui-modal-close" onClick={handleCloseModal}>
                                ×
                            </button>
                        </div>
                        <form onSubmit={handleSubmit}>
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
                                        <span className="category-manager-label">{t('cmp.device_list.image')}</span>
                                        <div className="category-manager-upload">
                                            <input
                                                className="category-manager-input"
                                                placeholder="/static/uploads/category.jpg"
                                                value={formValues.image ?? ''}
                                                onChange={(event) =>
                                                    setFormValues((prev) => ({ ...prev, image: event.target.value }))
                                                }
                                            />
                                            <input
                                                ref={fileInputRef}
                                                type="file"
                                                accept="image/*"
                                                className="category-manager-file"
                                                onChange={(event) => {
                                                    const file = event.target.files?.[0];
                                                    if (file) handleImageUpload(file);
                                                    event.currentTarget.value = '';
                                                }}
                                            />
                                            <button
                                                type="button"
                                                className="ui-button ui-button-outline"
                                                onClick={() => fileInputRef.current?.click()}
                                                disabled={uploading}
                                            >
                                                <UploadCloud size={16} />
                                                {uploading ? t('common.loading', 'Uploading') : t('cmp.device_detail.upload')}
                                            </button>
                                        </div>
                                        {formValues.image ? (
                                            <div className="category-manager-preview">
                                                <img src={getImageUrl(formValues.image)} alt="Category preview" />
                                            </div>
                                        ) : null}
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
                                <button type="button" className="ui-button" onClick={handleCloseModal}>
                                    {t('common.cancel', 'Cancel')}
                                </button>
                                <button type="submit" className="ui-button ui-button-primary">
                                    {editingCategory ? t('common.save', 'Save') : t('common.create', 'Create')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CategoryManager;
