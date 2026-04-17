import React, { useState, useRef } from 'react';
import Cropper from 'react-cropper';
import { useTranslation } from 'react-i18next';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { RefreshCcw } from 'lucide-react';
import 'cropperjs/dist/cropper.css';
import '../../styles/common/media/image-crop-modal.css';

interface ReactCropperElement extends HTMLImageElement {
    cropper?: any;
}

interface ImageCropModalProps {
    isOpen: boolean;
    onClose: () => void;
    imageSrc: string;
    onCropCompleteAction: (croppedFile: File) => void;
    aspectRatio?: number;
    fileName?: string;
}

const ImageCropModal: React.FC<ImageCropModalProps> = ({
    isOpen,
    onClose,
    imageSrc,
    onCropCompleteAction,
    aspectRatio,
    fileName = 'avatar.jpg'
}) => {
    const { t } = useTranslation();
    const cropperRef = useRef<ReactCropperElement>(null);
    const [isLoading, setIsLoading] = useState(false);

    const handleConfirm = async () => {
        if (!cropperRef.current?.cropper) return;
        const cropper = cropperRef.current.cropper;

        try {
            setIsLoading(true);

            // Xác định định dạng tệp để quyết định giữ nền trong suốt hay lấp trắng
            const lowerName = fileName.toLowerCase();
            const mimeType = lowerName.endsWith('.png') ? 'image/png' : (lowerName.endsWith('.webp') ? 'image/webp' : 'image/jpeg');

            // Lấy canvas đã crop (với nền trắng nếu là JPEG)
            const canvas = cropper.getCroppedCanvas({
                fillColor: mimeType === 'image/jpeg' ? '#fff' : 'transparent',
                imageSmoothingEnabled: true,
                imageSmoothingQuality: 'high',
            });

            if (!canvas) {
                console.error("Canvas is empty");
                return;
            }

            canvas.toBlob((blob: Blob | null) => {
                if (blob) {
                    const finalFile = new File([blob], fileName, { type: mimeType });
                    onCropCompleteAction(finalFile);
                }
                setIsLoading(false);
                onClose();
            }, mimeType, 0.9);

        } catch (e) {
            console.error('Lỗi khi crop ảnh:', e);
            setIsLoading(false);
            onClose();
        }
    };

    const handleRotate = () => {
        if (cropperRef.current?.cropper) {
            cropperRef.current.cropper.rotate(90);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={t('common.crop_image', 'Chỉnh sửa hình ảnh')}
            width="800px"
            footer={null}
        >
            <div className="crop-modal-content">
                <div className="crop-container" style={{ width: '100%', height: '400px', backgroundColor: '#222' }}>
                    <Cropper
                        src={imageSrc}
                        style={{ height: '100%', width: '100%' }}
                        initialAspectRatio={aspectRatio || NaN}
                        guides={true} // Bật lưới lưới đứt khúc như trong ảnh
                        ref={cropperRef}
                        viewMode={1}
                        zoomable={true}
                        background={true}
                        autoCropArea={0.8}
                    />
                </div>
                <div className="crop-controls" style={{ marginTop: '15px' }}>
                    <div className="control-row">
                        <Button variant="outline" onClick={handleRotate} size="small">
                            <RefreshCcw size={16} style={{ marginRight: '8px' }} />
                            {t('common.rotate_90', 'Xoay 90 độ')}
                        </Button>
                        <span style={{ marginLeft: '15px', color: '#666', fontSize: '13px' }}>
                            {t('common.crop_hint', 'Dùng chuột lăn để thu phóng, kéo để di chuyển ảnh')}
                        </span>
                    </div>
                </div>
                <div className="crop-actions" style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                    <Button variant="secondary" onClick={onClose} disabled={isLoading}>
                        {t('common.cancel', 'Hủy')}
                    </Button>
                    <Button variant="primary" onClick={handleConfirm} loading={isLoading}>
                        {t('common.confirm', 'Xác nhận Crop')}
                    </Button>
                </div>
            </div>
        </Modal>
    );
};

export default ImageCropModal;
