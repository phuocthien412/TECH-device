import React from 'react';
import { Lock, Home, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Card from '../ui/Card';
import Button from '../ui/Button';
import { useConfirmPopup } from '../common/ConfirmPopup';
import '../../styles/common/pages/unauthorized.css';

const Unauthorized: React.FC = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const { confirm } = useConfirmPopup();

    const handleGoBack = () => {
        navigate('/client/dashboard');
    };

    return (
        <div className="unauthorized-page">
            <Card className="unauthorized-card">
                <div className="unauthorized-icon">
                    <Lock size={56} />
                </div>
                <h1 className="unauthorized-title">{t('common.unauthorized_title')}</h1>
                <div className="unauthorized-subtitle">
                    <p>{t('common.unauthorized_subtitle')}</p>
                    <p>{t('common.unauthorized_description')}</p>
                </div>
                <div className="unauthorized-info">
                    <User size={18} />
                    <span>{t('common.unauthorized_info')}</span>
                </div>
                <div className="unauthorized-actions">
                    <Button
                        variant="primary"
                        icon={<Home size={16} />}
                        onClick={handleGoBack}
                    >
                        {t('common.go_to_client_portal')}
                    </Button>
                    <Button
                        variant="secondary"
                        onClick={() =>
                            confirm({
                                title: t('common.confirm', 'Confirm'),
                                content: t('common.go_back_confirm', 'Go back to previous page?'),
                                onConfirm: () => navigate(-1),
                            })
                        }
                    >
                        {t('common.go_back', 'Go Back')}
                    </Button>
                </div>
            </Card>
        </div>
    );
};

export default Unauthorized;
