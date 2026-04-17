import React, { useRef, useState, useEffect } from 'react';
import { Trash2, UploadCloud } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNotify } from '../../hooks/useNotify';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import Card from '../../components/ui/Card';
import ImageCropModal from './ImageCropModal';
import '../../styles/common/media/image-uploader.css';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (image: string | File) => {
    if (image instanceof File) {
        return URL.createObjectURL(image);
    }
    if (!image) return '';
    if (image.startsWith('http')) return image;
    return `${FILE_BASE_URL}${image}`;
};

interface ImageUploaderProps {
    value?: (string | File)[];
    onChange?: (value: (string | File)[]) => void;
    maxCount?: number;
    title?: React.ReactNode;
    isMobile?: boolean;
    variant?: 'card' | 'minimal' | 'avatar';
    emptyText?: string;
    enableCrop?: boolean;
}

const ImageUploader: React.FC<ImageUploaderProps> = ({
    value = [],
    onChange,
    maxCount = 5,
    title,
    isMobile = false,
    variant = 'card',
    emptyText,
    enableCrop = false,
}) => {
    const { t } = useTranslation();
    const { notify } = useNotify();
    const { confirmDelete } = useConfirmPopup();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [pendingCropFile, setPendingCropFile] = useState<string | null>(null);
    const [isCropModalOpen, setIsCropModalOpen] = useState(false);

    useEffect(() => {
        return () => {
            if (pendingCropFile) setPendingCropFile(null);
        };
    }, []);

    const images = Array.isArray(value) ? value.filter(Boolean) : (value ? [value] : []);

    const handleImageSelect = (files: FileList | null) => {
        if (!files || !files.length) return;

        if (maxCount > 1 && images.length >= maxCount) {
            notify('warning', t('common.warning', 'Warning'), t('cmp.device_detail.max_images_warning'));
            return;
        }

        const pending = Array.from(files);

        // Validate File Size (Max 20MB)
        const MAX_SIZE_BYTES = 20 * 1024 * 1024; // 20MB
        const validFiles: File[] = [];

        pending.forEach(file => {
            if (file.size > MAX_SIZE_BYTES) {
                notify('error', t('common.error', 'Error'), `${file.name}: ${t('cmp.device_detail.file_too_large', 'File too large! (Max 20MB)')}`);
            } else {
                validFiles.push(file);
            }
        });

        if (validFiles.length === 0) return;

        const shouldCrop = (variant === 'avatar' || enableCrop) && validFiles.length === 1;

        if (shouldCrop) {
            const file = validFiles[0];
            const reader = new FileReader();
            reader.addEventListener('load', () => {
                setPendingCropFile(reader.result?.toString() || null);
                setIsCropModalOpen(true);
            });
            reader.readAsDataURL(file);
            return;
        }

        // Calculate how many we can add
        const remainingSlots = maxCount === 1 ? 1 : maxCount - images.length;
        // If maxCount is 1, we replace the existing one, so we take the first new file
        const toUpload = maxCount === 1 ? [validFiles[0]] : validFiles.slice(0, remainingSlots);

        if (maxCount === 1) {
            onChange?.([toUpload[0]]);
        } else {
            onChange?.([...images, ...toUpload]);
        }
    };

    const handleCropComplete = (croppedFile: File) => {
        if (maxCount === 1) {
            onChange?.([croppedFile]);
        } else {
            onChange?.([...images, croppedFile]);
        }
        setIsCropModalOpen(false);
        setPendingCropFile(null);
    };

    const handleRemoveImage = (target: string | File) => {
        if (maxCount === 1) {
            onChange?.([]);
        } else {
            const filtered = images.filter((img) => img !== target);
            onChange?.(filtered);
        }
    };

    const confirmRemoveImage = (target: string | File) => {
        confirmDelete({
            title: t('common.confirm', 'Confirm'),
            content: t('cmp.device_detail.remove_image_confirm', 'Remove this image?'),
            onConfirm: () => handleRemoveImage(target),
        });
    };

    const renderExceededWarning = () => {
        if (maxCount > 1 && images.length >= maxCount) {
            return t('cmp.device_detail.max_images_warning');
        }
        return null;
    };

    const UploadButton = (
        <>
            <input
                ref={fileInputRef}
                type="file"
                multiple={maxCount > 1}
                accept="image/*"
                className="image-uploader-file-input"
                style={{ display: 'none' }}
                onChange={(event) => {
                    handleImageSelect(event.target.files);
                    event.currentTarget.value = '';
                }}
                disabled={maxCount > 1 && images.length >= maxCount}
            />
            <button
                type="button"
                className={`ui-button ui-button-outline ${variant === 'avatar' ? 'ui-button-icon-only' : ''}`}
                onClick={() => fileInputRef.current?.click()}
                disabled={maxCount > 1 && images.length >= maxCount}
                title={renderExceededWarning() || t('cmp.device_detail.upload')}
                style={variant === 'avatar' ? { borderRadius: '50%', width: 32, height: 32, padding: 0 } : undefined}
            >
                <UploadCloud size={16} />
                {variant !== 'avatar' && (
                    <>
                        {t('cmp.device_detail.upload')}
                        {maxCount > 1 && ` (${images.length}/${maxCount})`}
                    </>
                )}
            </button>
        </>
    );

    const ImageGrid = (
        <div className={`image-uploader-grid ${variant} ${isMobile ? 'mobile' : ''}`}>
            {images.map((img, index) => (
                <div key={index} className={`image-uploader-item ${variant}`}>
                    <img
                        src={getImageUrl(img)}
                        className={`image-uploader-preview ${variant} ${isMobile ? 'mobile' : ''}`}
                        onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            if (target.src !== window.location.origin + '/images/customer-logo.png') {
                                target.src = '/images/customer-logo.png';
                            }
                        }}
                        alt="Uploaded"
                    />
                    <button
                        type="button"
                        className="ui-button ui-button-ghost ui-button-danger"
                        onClick={() => confirmRemoveImage(img)}
                    >
                        <Trash2 size={14} />
                        {t('cmp.device_detail.remove', 'Remove')}
                    </button>
                </div>
            ))}
            {images.length === 0 && (
                <div className={`image-uploader-empty ${variant}`}>
                    <img
                        src="/images/customer-logo.png"
                        width={variant === 'avatar' ? 80 : 120}
                        alt="Placeholder"
                        style={variant === 'avatar' ? { borderRadius: '50%' } : undefined}
                    />
                    {emptyText && <p>{emptyText}</p>}
                </div>
            )}
        </div>
    );

    const getPendingFileExtension = () => {
        if (!pendingCropFile) return 'jpg';
        const match = pendingCropFile.match(/data:image\/([a-zA-Z0-9]+);base64,/);
        if (match && match[1] === 'png') return 'png';
        if (match && match[1] === 'webp') return 'webp';
        return 'jpg';
    };

    const CropModal = pendingCropFile && isCropModalOpen && (
        <ImageCropModal
            isOpen={isCropModalOpen}
            onClose={() => {
                setIsCropModalOpen(false);
                setPendingCropFile(null);
            }}
            imageSrc={pendingCropFile}
            onCropCompleteAction={handleCropComplete}
            aspectRatio={variant === 'avatar' ? 1 : undefined} // Don't enforce 16/9 for cards
            fileName={`uploaded_image_cropped.${getPendingFileExtension()}`}
        />
    );

    if (variant === 'card') {
        const defaultTitle = t('cmp.device_detail.images');
        return (
            <Card
                title={title === undefined ? defaultTitle : title}
                className="image-uploader-card"
                extra={UploadButton}
            >
                {ImageGrid}
                {CropModal}
            </Card>
        );
    }

    // Minimal or Avatar variant
    return (
        <div className={`image-uploader-container ${variant}`}>
            {variant === 'minimal' &&
                <div className="image-uploader-header">
                    {title && <label className="image-uploader-label">{title}</label>}
                    {UploadButton}
                </div>
            }
            {variant === 'avatar' && (
                <div className="image-uploader-avatar-wrapper">
                    {ImageGrid}
                    <div className="image-uploader-avatar-actions">
                        {UploadButton}
                        {images.length > 0 && (
                            <button
                                type="button"
                                className="ui-button ui-button-danger ui-button-icon-only"
                                onClick={() => confirmRemoveImage(images[0])}
                                title={t('common.delete', 'Delete')}
                                style={{ borderRadius: '50%', width: 32, height: 32, padding: 0 }}
                            >
                                <Trash2 size={16} />
                            </button>
                        )}
                    </div>
                </div>
            )}

            {variant === 'minimal' && ImageGrid}
            
            {CropModal}
        </div>
    );
};

export default ImageUploader;
