import React, { useState, useRef } from 'react';
import ReactCrop, { type Crop, type PixelCrop, centerCrop, makeAspectCrop } from 'react-image-crop';
import { useTranslation } from 'react-i18next';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import getCroppedImg from '../../utils/cropImage';
import { RefreshCcw } from 'lucide-react';
import 'react-image-crop/dist/ReactCrop.css';
import '../../styles/common/media/image-crop-modal.css';

interface ImageCropModalProps {
    isOpen: boolean;
    onClose: () => void;
    imageSrc: string;
    onCropCompleteAction: (croppedFile: File) => void;
    aspectRatio?: number;
    fileName?: string;
}

// Center the crop out of the box
function centerAspectCrop(mediaWidth: number, mediaHeight: number, aspect: number) {
    return centerCrop(
        makeAspectCrop(
            {
                unit: '%',
                width: 90,
            },
            aspect,
            mediaWidth,
            mediaHeight
        ),
        mediaWidth,
        mediaHeight
    )
}

const ImageCropModal: React.FC<ImageCropModalProps> = ({
    isOpen,
    onClose,
    imageSrc,
    onCropCompleteAction,
    aspectRatio = 1,
    fileName = 'avatar.jpg'
}) => {
    const { t } = useTranslation();
    const [crop, setCrop] = useState<Crop>();
    const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
    // Scale features standard for corner-drag croppers
    const [scale, setScale] = useState(1);
    const [rotation, setRotation] = useState(0);
    const [isLoading, setIsLoading] = useState(false);
    
    const imgRef = useRef<HTMLImageElement>(null);

    function onImageLoad(e: React.SyntheticEvent<HTMLImageElement>) {
        if (aspectRatio) {
            const { width, height } = e.currentTarget;
            setCrop(centerAspectCrop(width, height, aspectRatio));
        }
    }

    const handleConfirm = async () => {
        if (!completedCrop || !imageSrc || !imgRef.current) return;
        try {
            setIsLoading(true);
            
            // Standardizing pixelCrop parameters corresponding to image scaling/rotation
            const pixelCropFixed = {
                x: completedCrop.x,
                y: completedCrop.y,
                width: completedCrop.width,
                height: completedCrop.height
            };

            const croppedFile = await getCroppedImg(imageSrc, pixelCropFixed, rotation, fileName, scale);
            if (croppedFile) {
                onCropCompleteAction(croppedFile);
            }
        } catch (e) {
            console.error('Lỗi khi crop ảnh:', e);
        } finally {
            setIsLoading(false);
            onClose();
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={t('common.crop_image', 'Chỉnh sửa hình ảnh')}
            width="600px"
            footer={null}
        >
            <div className="crop-modal-content">
                <div className="crop-container" style={{ display: 'flex', justifyContent: 'center', backgroundColor: '#222' }}>
                    <ReactCrop
                        crop={crop}
                        onChange={(_, percentCrop) => setCrop(percentCrop)}
                        onComplete={(c) => setCompletedCrop(c)}
                        aspect={aspectRatio}
                        circularCrop={aspectRatio === 1}
                    >
                        <img
                            ref={imgRef}
                            src={imageSrc}
                            alt="Crop me"
                            style={{ 
                                transform: `scale(${scale}) rotate(${rotation}deg)`,
                                maxHeight: '400px',
                                objectFit: 'contain'
                            }}
                            onLoad={onImageLoad}
                        />
                    </ReactCrop>
                </div>
                <div className="crop-controls">
                    <div className="control-row">
                        <span className="control-label">{t('common.zoom', 'Thu phóng')}:</span>
                        <input
                            type="range"
                            value={scale}
                            min={0.1}
                            max={3}
                            step={0.1}
                            aria-labelledby="Zoom"
                            onChange={(e) => setScale(Number(e.target.value))}
                            className="zoom-range"
                        />
                    </div>
                    <div className="control-row">
                        <RefreshCcw size={18} className="control-icon" />
                        <span className="control-label">{t('common.rotate', 'Xoay góc')}:</span>
                        <input
                            type="range"
                            value={rotation}
                            min={0}
                            max={360}
                            step={1}
                            aria-labelledby="Rotation"
                            onChange={(e) => setRotation(Number(e.target.value))}
                            className="rotation-range"
                        />
                    </div>
                </div>
                <div className="crop-actions">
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
