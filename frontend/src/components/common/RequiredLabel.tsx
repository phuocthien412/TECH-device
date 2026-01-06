import React from 'react';
import { Typography } from 'antd';

const { Text } = Typography;

interface RequiredLabelProps {
    label: string;
    showStar?: boolean; // Defaults to true
}

export const RequiredLabel: React.FC<RequiredLabelProps> = ({ label, showStar = true }) => {
    return (
        <span>
            {label} {showStar && <Text type="danger">*</Text>}
        </span>
    );
};

export default RequiredLabel;
