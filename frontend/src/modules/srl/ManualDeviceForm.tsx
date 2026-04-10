import React, { useEffect, useMemo, useRef, useState } from 'react';
import ImageUploader from '../../components/common/ImageUploader';
import { ArrowLeft, Save } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import axiosClient from '../../api/axiosClient';
import type { ApiResponse, BrandSummary, CategorySummary } from '../../types/admin';
import type { Device } from '../../types/customer';
import RequiredLabel from '../../components/common/RequiredLabel';
import Card from '../../components/ui/Card';
import Select from '../../components/ui/Select';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import { useNotify } from '../../hooks/useNotify';
import '../../styles/admin/srl/manual-device-form.css';



type FormState = {
    name: string;
    end_user: string;
    product_model: string;
    contract_id: string;
    deal_name: string;
    brand: string;
    category: string;
    service_status: string;
    serial_number: string;
    quantity: number;
    service_level_agreement: string;
    maintenance_year: number;
    start_date: string;
    end_date: string;
    note: string;
    images: (string | File)[];
};

type FormErrors = Partial<Record<keyof FormState, string>>;

const ManualDeviceForm: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { confirm } = useConfirmPopup();
    const { notify, contextHolder } = useNotify();
    const [submitting, setSubmitting] = useState(false);
    const [brands, setBrands] = useState<BrandSummary[]>([]);
    const [categories, setCategories] = useState<CategorySummary[]>([]);
    const [errors, setErrors] = useState<FormErrors>({});
    const hasInitialized = useRef(false);


    const initialState: FormState = useMemo(() => ({
        name: '',
        end_user: '',
        product_model: '',
        contract_id: '',
        deal_name: '',
        brand: '',
        category: '',
        service_status: '',
        serial_number: '',
        quantity: 1,
        service_level_agreement: '',
        maintenance_year: 1,
        start_date: dayjs().format('YYYY-MM-DD'),
        end_date: '',
        note: '',
        images: [],
    }), []);

    const [form, setForm] = useState<FormState>(initialState);
    const initialRef = useRef<FormState>(initialState);

    const serviceStatusOptions = useMemo(() => ([
        { value: 'normal', label: t('cmp.device_list.service_status_normal') },
        { value: 'replaced', label: t('cmp.device_list.service_status_replaced') },
        { value: 'exchanged', label: t('cmp.device_list.service_status_exchanged') },
        { value: 'repaired', label: t('cmp.device_list.service_status_repaired') },
    ]), [t]);

    useEffect(() => {
        if (hasInitialized.current) return;
        const loadMeta = async () => {
            hasInitialized.current = true;
            try {
                const [brandRes, categoryRes] = await Promise.all([
                    axiosClient.get<ApiResponse<BrandSummary[]>>('/brands'),
                    axiosClient.get<ApiResponse<CategorySummary[]>>('/categories'),
                ]);
                const brandApiResponse = brandRes as unknown as ApiResponse<BrandSummary[]>;
                const categoryApiResponse = categoryRes as unknown as ApiResponse<CategorySummary[]>;
                setBrands((brandApiResponse.success && Array.isArray(brandApiResponse.data)) ? brandApiResponse.data : []);
                setCategories((categoryApiResponse.success && Array.isArray(categoryApiResponse.data)) ? categoryApiResponse.data : []);
            } catch (error) {
                console.error('Failed to load brands/categories', error);
                notify('error', t('common.error'), t('cmp.manual_device.error'));
            }
        };
        loadMeta();
    }, [notify, t]);

    const hasChanges = useMemo(() => JSON.stringify(form) !== JSON.stringify(initialRef.current), [form]);

    const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
        setForm((prev) => ({ ...prev, [key]: value }));
        setErrors((prev) => ({ ...prev, [key]: undefined }));
    };

    const validate = (): FormErrors => {
        const nextErrors: FormErrors = {};
        const requiredFields: Array<keyof FormState> = [
            'name',
            'end_user',
            'product_model',
            'contract_id',
            'deal_name',
            'brand',
            'category',
            'serial_number',
            'quantity',
            'service_level_agreement',
            'maintenance_year',
            'start_date',
            'end_date',
        ];

        requiredFields.forEach((field) => {
            const value = form[field];
            if (typeof value === 'string' && !value.trim()) {
                nextErrors[field] = t('cmp.manual_device.required');
            }
            if (typeof value === 'number' && Number.isNaN(value)) {
                nextErrors[field] = t('cmp.manual_device.required');
            }
        });

        if (form.quantity <= 0) {
            nextErrors.quantity = t('cmp.manual_device.required');
        }

        if (form.maintenance_year < 0) {
            nextErrors.maintenance_year = t('cmp.manual_device.required');
        }

        if (form.maintenance_year < 0) {
            nextErrors.maintenance_year = t('cmp.manual_device.required');
        }

        const today = dayjs().startOf('day');
        if (form.start_date) {
            const start = dayjs(form.start_date);
            if (start.isBefore(today)) {
                nextErrors.start_date = t('cmp.manual_device.date_past_error', 'Date cannot be in the past');
            }
        }

        if (form.end_date) {
            const end = dayjs(form.end_date);
            if (end.isBefore(today)) {
                nextErrors.end_date = t('cmp.manual_device.date_past_error', 'Date cannot be in the past');
            }
            if (form.start_date && end.isBefore(dayjs(form.start_date))) {
                nextErrors.end_date = t('cmp.manual_device.end_date_invalid', 'End date must be after start date');
            }
        }

        return nextErrors;
    };





    const handleSubmit = async () => {
        const validationErrors = validate();
        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            notify('warning', t('common.warning', 'Warning'), t('cmp.manual_device.required'));
            return;
        }

        confirm({
            title: t('common.confirm', 'Confirm'),
            content: t('cmp.manual_device.confirm_submit', 'Create this device with the provided details?'),
            onConfirm: async () => {
                try {
                    setSubmitting(true);

                    // Upload images
                    const finalImages: string[] = [];
                    for (const img of form.images) {
                        if (img instanceof File) {
                            const formData = new FormData();
                            formData.append('file', img);
                            formData.append('folder', 'srl/manual-device');
                            try {
                                const response = await axiosClient.post('/uploads/images', formData, {
                                    headers: { 'Content-Type': 'multipart/form-data' },
                                });
                                const data = response as { data?: { url?: string } };
                                if (data?.data?.url) {
                                    finalImages.push(data.data.url);
                                }
                            } catch (uploadErr) {
                                console.error('Image upload failed', uploadErr);
                                notify('error', t('common.error'), t('cmp.device_detail.upload_failed'));
                                setSubmitting(false);
                                return;
                            }
                        } else {
                            finalImages.push(img);
                        }
                    }

                    const selectedBrand = brands.find((b) => b._id === form.brand);
                    const selectedCategory = categories.find((c) => c._id === form.category);

                    const specKeys = [
                        'end_user', 'contract_id', 'deal_name', 'product_model', 'serial_number',
                        'quantity', 'start_date', 'end_date', 'service_level_agreement',
                        'maintenance_year', 'note'
                    ];

                    const payload = {
                        name: form.name,
                        brand_id: selectedBrand?._id,
                        brand: selectedBrand?.name || undefined,
                        category_id: selectedCategory?._id,
                        category: selectedCategory?.name || undefined,
                        service_status: form.service_status || undefined,
                        display: {
                            end_user: form.end_user,
                            contract_id: form.contract_id,
                            deal_name: form.deal_name,
                            product_model: form.product_model,
                            serial_number: form.serial_number,
                            quantity: form.quantity,
                            start_date: form.start_date || undefined,
                            end_date: form.end_date || undefined,
                            service_level_agreement: form.service_level_agreement,
                            maintenance_year: form.maintenance_year,
                            note: form.note,
                        },
                        spec_order: specKeys,
                        images: finalImages,
                    };

                    await axiosClient.post<ApiResponse<Device[]>>('/srl/import/save', [payload]);
                    notify('success', t('common.success'), t('cmp.manual_device.success'));
                    navigate('/admin/srl/devices');
                } catch (error) {
                    console.error('Create device failed', error);
                    notify('error', t('common.error'), t('cmp.manual_device.error'));
                } finally {
                    setSubmitting(false);
                }
            },
        });
    };

    const handleBack = () => {
        if (!hasChanges) {
            navigate('/admin/srl/devices');
            return;
        }
        confirm({
            title: t('common.confirm', 'Confirm'),
            content: t('cmp.device_detail.unsaved_changes_warning', 'You have unsaved changes. Are you sure you want to leave?'),
            okType: 'danger',
            onConfirm: () => navigate('/admin/srl/devices'),
        });
    };

    return (
        <div className="manual-device-page">
            {contextHolder}
            <div className="manual-device-header">
                <div>
                    <h2 className="manual-device-title">{t('cmp.manual_device.title')}</h2>
                    <p className="manual-device-subtitle">{t('cmp.manual_device.description')}</p>
                </div>
            </div>

            <Card className="manual-device-card">
                <div className="manual-device-grid">
                    {/* General Information */}
                    <h3 className="manual-device-section-title">{t('cmp.manual_device.sections.general')}</h3>

                    <div className="manual-device-field">
                        <label className="manual-device-label">
                            <RequiredLabel label={t('cmp.manual_device.fields.name')} />
                        </label>
                        <Input
                            value={form.name}
                            onChange={(event) => updateField('name', event.target.value)}
                            placeholder={t('cmp.manual_device.placeholders.name')}
                            className="manual-device-input"
                        />
                        {errors.name && <span className="manual-device-error">{errors.name}</span>}
                    </div>

                    <div className="manual-device-field">
                        <label className="manual-device-label">
                            <RequiredLabel label={t('cmp.manual_device.fields.end_user')} />
                        </label>
                        <Input
                            value={form.end_user}
                            onChange={(event) => updateField('end_user', event.target.value)}
                            placeholder={t('cmp.manual_device.placeholders.end_user')}
                            className="manual-device-input"
                        />
                        {errors.end_user && <span className="manual-device-error">{errors.end_user}</span>}
                    </div>

                    <div className="manual-device-field">
                        <label className="manual-device-label">
                            <RequiredLabel label={t('cmp.manual_device.fields.product_model')} />
                        </label>
                        <Input
                            value={form.product_model}
                            onChange={(event) => updateField('product_model', event.target.value)}
                            placeholder="Aruba AP-505"
                            className="manual-device-input"
                        />
                        {errors.product_model && <span className="manual-device-error">{errors.product_model}</span>}
                    </div>

                    <div className="manual-device-field">
                        <label className="manual-device-label">
                            <RequiredLabel label={t('cmp.manual_device.fields.deal_name')} />
                        </label>
                        <Input
                            value={form.deal_name}
                            onChange={(event) => updateField('deal_name', event.target.value)}
                            placeholder={t('cmp.manual_device.placeholders.deal_name')}
                            className="manual-device-input"
                        />
                        {errors.deal_name && <span className="manual-device-error">{errors.deal_name}</span>}
                    </div>

                    <div className="manual-device-field">
                        <label className="manual-device-label">
                            <RequiredLabel label={t('cmp.manual_device.fields.contract_id')} />
                        </label>
                        <Input
                            value={form.contract_id}
                            onChange={(event) => updateField('contract_id', event.target.value)}
                            placeholder={t('cmp.manual_device.placeholders.contract_id')}
                            className="manual-device-input"
                        />
                        {errors.contract_id && <span className="manual-device-error">{errors.contract_id}</span>}
                    </div>

                    <div className="manual-device-field">
                        <label className="manual-device-label">
                            <RequiredLabel label={t('cmp.manual_device.fields.brand')} />
                        </label>
                        <Select
                            showSearch
                            allowClear
                            placeholder={t('cmp.manual_device.placeholders.brand')}
                            options={brands.map((b) => ({ label: b.name, value: b._id }))}
                            value={form.brand}
                            onChange={(value) => updateField('brand', value)}
                            size="medium"
                            bordered
                        />
                        {errors.brand && <span className="manual-device-error">{errors.brand}</span>}
                    </div>

                    <div className="manual-device-field">
                        <label className="manual-device-label">
                            <RequiredLabel label={t('cmp.manual_device.fields.category')} />
                        </label>
                        <Select
                            showSearch
                            allowClear
                            placeholder={t('cmp.manual_device.placeholders.category')}
                            options={categories.map((c) => ({ label: c.name, value: c._id }))}
                            value={form.category}
                            onChange={(value) => updateField('category', value)}
                            size="medium"
                            bordered
                        />
                        {errors.category && <span className="manual-device-error">{errors.category}</span>}
                    </div>

                    {/* Product Details */}
                    <h3 className="manual-device-section-title">{t('cmp.manual_device.sections.details')}</h3>

                    <div className="manual-device-field">
                        <label className="manual-device-label">{t('cmp.manual_device.fields.service_status')}</label>
                        <Select
                            allowClear
                            placeholder={t('cmp.manual_device.placeholders.service_status')}
                            options={serviceStatusOptions}
                            value={form.service_status}
                            onChange={(value) => updateField('service_status', value)}
                            size="medium"
                            bordered
                        />
                    </div>

                    <div className="manual-device-field">
                        <label className="manual-device-label">
                            <RequiredLabel label={t('cmp.manual_device.fields.serial_number')} />
                        </label>
                        <Input
                            value={form.serial_number}
                            onChange={(event) => updateField('serial_number', event.target.value)}
                            placeholder="SN123456789"
                            className="manual-device-input"
                        />
                        {errors.serial_number && <span className="manual-device-error">{errors.serial_number}</span>}
                    </div>

                    <div className="manual-device-field">
                        <label className="manual-device-label">
                            <RequiredLabel label={t('cmp.manual_device.fields.quantity')} />
                        </label>
                        <Input
                            type="number"
                            min={1}
                            className="manual-device-input"
                            value={form.quantity}
                            onChange={(event) => updateField('quantity', Number(event.target.value))}
                        />
                        {errors.quantity && <span className="manual-device-error">{errors.quantity}</span>}
                    </div>

                    <div className="manual-device-field">
                        <label className="manual-device-label">
                            <RequiredLabel label={t('cmp.manual_device.fields.service_level_agreement')} />
                        </label>
                        <Input
                            value={form.service_level_agreement}
                            onChange={(event) => updateField('service_level_agreement', event.target.value)}
                            placeholder={t('cmp.manual_device.placeholders.service_level_agreement')}
                            className="manual-device-input"
                        />
                        {errors.service_level_agreement && <span className="manual-device-error">{errors.service_level_agreement}</span>}
                    </div>

                    <div className="manual-device-field">
                        <label className="manual-device-label">
                            <RequiredLabel label={t('cmp.manual_device.fields.maintenance_year')} />
                        </label>
                        <div className="manual-device-unit">
                            <Input
                                type="number"
                                min={0}
                                className="manual-device-input"
                                value={form.maintenance_year}
                                onChange={(event) => updateField('maintenance_year', Number(event.target.value))}
                            />
                            <span>Year</span>
                        </div>
                        {errors.maintenance_year && <span className="manual-device-error">{errors.maintenance_year}</span>}
                    </div>

                    {/* Timeline */}
                    <h3 className="manual-device-section-title">{t('cmp.manual_device.sections.timeline')}</h3>

                    <div className="manual-device-field">
                        <label className="manual-device-label">
                            <RequiredLabel label={t('cmp.manual_device.fields.start_date')} />
                        </label>
                        <Input
                            type="date"
                            className="manual-device-input"
                            value={form.start_date}
                            min={new Date().toISOString().split('T')[0]}
                            onChange={(event) => updateField('start_date', event.target.value)}
                        />
                        {errors.start_date && <span className="manual-device-error">{errors.start_date}</span>}
                    </div>

                    <div className="manual-device-field">
                        <label className="manual-device-label">
                            <RequiredLabel label={t('cmp.manual_device.fields.end_date')} />
                        </label>
                        <Input
                            type="date"
                            className="manual-device-input"
                            value={form.end_date}
                            min={form.start_date || new Date().toISOString().split('T')[0]}
                            onChange={(event) => updateField('end_date', event.target.value)}
                        />
                        {errors.end_date && <span className="manual-device-error">{errors.end_date}</span>}
                    </div>

                    {/* Additional */}
                    <h3 className="manual-device-section-title">{t('cmp.manual_device.sections.additional')}</h3>

                    {/* Images */}
                    <div className="manual-device-field full">
                        <ImageUploader
                            title={t('cmp.device_detail.images')}
                            value={form.images}
                            onChange={(imgs) => updateField('images', imgs)}
                        />
                    </div>

                    <div className="manual-device-field full">
                        <label className="manual-device-label">{t('cmp.manual_device.fields.note')}</label>
                        <textarea
                            rows={4}
                            className="manual-device-textarea"
                            value={form.note}
                            placeholder={t('cmp.manual_device.placeholders.note')}
                            onChange={(event) => updateField('note', event.target.value)}
                        />
                    </div>
                </div>

                <div className="manual-device-actions">
                    <Button
                        variant="secondary"
                        icon={<ArrowLeft size={16} />}
                        onClick={handleBack}
                    >
                        {t('cmp.manual_device.back')}
                    </Button>
                    <Button
                        variant="primary"
                        icon={<Save size={16} />}
                        loading={submitting}
                        onClick={handleSubmit}
                    >
                        {t('cmp.manual_device.save')}
                    </Button>
                </div>
            </Card>
        </div>
    );
};

export default ManualDeviceForm;
