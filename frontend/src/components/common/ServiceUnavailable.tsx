import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Hammer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Button from '../ui/Button';
import '../../styles/common/pages/service-unavailable.css';

const ServiceUnavailable: React.FC = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();

    const handleRetry = () => {
        // Go to login to see if system is up or if they can log in as admin
        navigate('/login');
    };

    return (
        <div className="service-unavailable-container">
            <Hammer size={80} className="service-unavailable-icon" />
            
            <h1 className="service-unavailable-title">
                {t('error.503_title', 'Hệ thống đang bảo trì')}
            </h1>
            
            <p className="service-unavailable-message">
                {t('error.503_message', 'Xin lỗi, hệ thống hiện đang được bảo trì định kỳ để nâng cấp dịch vụ. Vui lòng quay lại sau ít phút.')}
            </p>
            
            <div className="service-unavailable-actions">
                <Button variant="primary" onClick={handleRetry}>
                    {t('common.retry', 'Thử lại')}
                </Button>
            </div>
        </div>
    );
};

export default ServiceUnavailable;
