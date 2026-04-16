export const createImage = (url: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
        const image = new Image();
        image.addEventListener('load', () => resolve(image));
        image.addEventListener('error', (error) => reject(error));
        image.setAttribute('crossOrigin', 'anonymous');
        image.src = url;
    });

export function getRadianAngle(degreeValue: number) {
    return (degreeValue * Math.PI) / 180;
}

/**
 * Hàm cắt ảnh bằng HTML Canvas dành riêng cho react-image-crop.
 */
export default async function getCroppedImg(
    imageSrc: string,
    pixelCrop: { x: number; y: number; width: number; height: number },
    rotation = 0,
    fileName = 'cropped.jpg',
    scale = 1
): Promise<File | null> {
    const image = await createImage(imageSrc);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!ctx) {
        return null;
    }

    const rotRad = getRadianAngle(rotation);

    // Tính toán bounding box của ảnh sau khi rotate để draw trọn vẹn lên canvas rỗng
    const { width: bBoxWidth, height: bBoxHeight } = rotateSize(
        image.width,
        image.height,
        rotation
    );

    canvas.width = bBoxWidth;
    canvas.height = bBoxHeight;

    // Determine mime type from fileName
    const lowerName = fileName.toLowerCase();
    const mimeType = lowerName.endsWith('.png') ? 'image/png' : (lowerName.endsWith('.webp') ? 'image/webp' : 'image/jpeg');

    // Fill the first canvas with white background if NOT png/webp (to avoid black background on transparent images)
    if (mimeType === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    
    ctx.translate(bBoxWidth / 2, bBoxHeight / 2);
    ctx.rotate(rotRad);
    ctx.scale(scale, scale);
    ctx.translate(-image.width / 2, -image.height / 2);

    ctx.drawImage(image, 0, 0);

    // Canvas thứ 2 để Crop đúng kích thước được chỉ định
    const croppedCanvas = document.createElement('canvas');
    const croppedCtx = croppedCanvas.getContext('2d');

    if (!croppedCtx) {
        return null;
    }

    croppedCanvas.width = pixelCrop.width;
    croppedCanvas.height = pixelCrop.height;

    // Lấp trắng cho canvas phụ nếu là JPEG
    if (mimeType === 'image/jpeg') {
        croppedCtx.fillStyle = '#ffffff';
        croppedCtx.fillRect(0, 0, croppedCanvas.width, croppedCanvas.height);
    }

    croppedCtx.drawImage(
        canvas,
        pixelCrop.x,
        pixelCrop.y,
        pixelCrop.width,
        pixelCrop.height,
        0,
        0,
        pixelCrop.width,
        pixelCrop.height
    );

    return new Promise((resolve, reject) => {
        croppedCanvas.toBlob((file) => {
            if (file) {
                const finalFile = new File([file], fileName, { type: mimeType });
                resolve(finalFile);
            } else {
                reject(new Error('Canvas is empty'));
            }
        }, mimeType, 0.9);
    });
}

function rotateSize(width: number, height: number, rotation: number) {
    const rotRad = getRadianAngle(rotation);
    return {
        width: Math.abs(Math.cos(rotRad) * width) + Math.abs(Math.sin(rotRad) * height),
        height: Math.abs(Math.sin(rotRad) * width) + Math.abs(Math.cos(rotRad) * height),
    };
}
