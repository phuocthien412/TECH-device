// src/components/common/NotFound.tsx
// Version: 1.0 - Initial 404 Page
import React from 'react';
import { Button, Result } from 'antd';
import { useNavigate } from 'react-router-dom';

const NotFound: React.FC = () => {
    const navigate = useNavigate();

    return (
        <Result
            status="404"
            title="404"
            subTitle="Sorry, the page you visited does not exist."
            extra={
                <Button type="primary" onClick={() => navigate('/client/dashboard')}> 
                    Back Home
                </Button>
            }
        />
    );
};

export default NotFound;
