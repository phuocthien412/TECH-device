import React from 'react';
import { useCountUp } from '../../hooks/useCountUp';

interface AnimatedNumberProps {
    value: number;
    duration?: number;
}

const AnimatedNumber: React.FC<AnimatedNumberProps> = ({ value, duration = 2000 }) => {
    const count = useCountUp(value, duration);
    return <>{count}</>;
};

export default AnimatedNumber;
