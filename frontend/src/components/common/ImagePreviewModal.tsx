import React, { useState, useEffect } from 'react';
import { X, ZoomIn, ZoomOut, RotateCw, Download } from 'lucide-react';
import { createPortal } from 'react-dom';

interface ImagePreviewModalProps {
    src: string | null;
    visible: boolean;
    onClose: () => void;
    alt?: string;
}

const ImagePreviewModal: React.FC<ImagePreviewModalProps> = ({ src, visible, onClose, alt = 'Preview' }) => {
    const [scale, setScale] = useState(1);
    const [rotation, setRotation] = useState(0);
    const [isDragging, setIsDragging] = useState(false);
    const [position, setPosition] = useState({ x: 0, y: 0 });
    const [startPos, setStartPos] = useState({ x: 0, y: 0 });

    useEffect(() => {
        if (visible) {
            document.body.style.overflow = 'hidden';
            setScale(1);
            setRotation(0);
            setPosition({ x: 0, y: 0 });
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [visible]);

    if (!visible || !src) return null;

    const handleZoomIn = () => setScale(prev => Math.min(prev + 0.5, 5));
    const handleZoomOut = () => setScale(prev => Math.max(prev - 0.5, 0.5));
    const handleRotate = () => setRotation(prev => prev + 90);

    const handleDownload = async () => {
        try {
            const response = await fetch(src);
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `image-${Date.now()}.jpg`; // Simple name generation
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (error) {
            console.error('Download failed', error);
            // Fallback for same-origin or if fetch fails
            const link = document.createElement('a');
            link.href = src;
            link.download = `image-${Date.now()}.jpg`;
            link.target = '_blank';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
    };

    const handleMouseDown = (e: React.MouseEvent) => {
        if (scale > 1) {
            setIsDragging(true);
            setStartPos({ x: e.clientX - position.x, y: e.clientY - position.y });
        }
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (isDragging && scale > 1) {
            setPosition({
                x: e.clientX - startPos.x,
                y: e.clientY - startPos.y
            });
        }
    };

    const handleMouseUp = () => setIsDragging(false);

    return createPortal(
        <div
            className="image-preview-overlay"
            style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.9)',
                zIndex: 9999,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                backdropFilter: 'blur(5px)',
                animation: 'fadeIn 0.2s ease-out'
            }}
            onClick={onClose}
        >
            <div
                className="image-preview-content"
                style={{
                    position: 'relative',
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    cursor: scale > 1 ? (isDragging ? 'grabbing' : 'grab') : 'default'
                }}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                onClick={e => e.stopPropagation()}
                onWheel={(e) => {
                    e.stopPropagation();
                    if (e.deltaY < 0) handleZoomIn();
                    else handleZoomOut();
                }}
            >
                <img
                    src={src}
                    alt={alt}
                    style={{
                        maxWidth: '90%',
                        maxHeight: '85%',
                        transform: `translate(${position.x}px, ${position.y}px) scale(${scale}) rotate(${rotation}deg)`,
                        transition: isDragging ? 'none' : 'transform 0.2s ease-out',
                        userSelect: 'none',
                        pointerEvents: 'none' // Let events pass to container for drag
                    }}
                />
            </div>

            {/* Toolbar */}
            <div
                className="image-preview-toolbar"
                style={{
                    position: 'absolute',
                    bottom: '30px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    display: 'flex',
                    gap: '12px',
                    padding: '12px 20px',
                    backgroundColor: 'rgba(255, 255, 255, 0.1)',
                    backdropFilter: 'blur(10px)',
                    borderRadius: '50px',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.3)',
                    zIndex: 10000
                }}
                onClick={e => e.stopPropagation()}
            >
                <button
                    onClick={handleZoomOut}
                    className="preview-btn"
                    title="Zoom Out"
                    disabled={scale <= 0.5}
                    style={buttonStyle}
                >
                    <ZoomOut size={20} />
                </button>
                <button
                    onClick={handleZoomIn}
                    className="preview-btn"
                    title="Zoom In"
                    disabled={scale >= 5}
                    style={buttonStyle}
                >
                    <ZoomIn size={20} />
                </button>
                <div style={{ width: '1px', backgroundColor: 'rgba(255,255,255,0.2)', margin: '0 4px' }} />
                <button
                    onClick={handleRotate}
                    className="preview-btn"
                    title="Rotate"
                    style={buttonStyle}
                >
                    <RotateCw size={20} />
                </button>
                <button
                    onClick={handleDownload}
                    className="preview-btn"
                    title="Download"
                    style={buttonStyle}
                >
                    <Download size={20} />
                </button>
                <div style={{ width: '1px', backgroundColor: 'rgba(255,255,255,0.2)', margin: '0 4px' }} />
                <button
                    onClick={onClose}
                    className="preview-btn"
                    title="Close"
                    style={{ ...buttonStyle, backgroundColor: 'rgba(255, 59, 48, 0.2)', color: '#ff453a' }}
                >
                    <X size={20} />
                </button>
            </div>

            <style>{`
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                .preview-btn:hover {
                    background-color: rgba(255, 255, 255, 0.2);
                    transform: translateY(-2px);
                }
                .preview-btn:active {
                    transform: translateY(0);
                }
            `}</style>
        </div>,
        document.body
    );
};

const buttonStyle: React.CSSProperties = {
    background: 'transparent',
    border: 'none',
    color: '#fff',
    padding: '8px',
    borderRadius: '50%',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'all 0.2s ease',
    outline: 'none'
};

export default ImagePreviewModal;
