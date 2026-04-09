import { useState, useEffect } from 'react';

/**
 * A custom hook to animate a number from 0 to the target value over a duration.
 * @param end The target number to count up to.
 * @param duration The duration of the animation in milliseconds.
 * @returns The current animated count value.
 */
export const useCountUp = (end: number, duration: number = 2000): number => {
    const [count, setCount] = useState(0);

    useEffect(() => {
        let startTime: number | null = null;
        let animationFrame: number;

        const animate = (timestamp: number) => {
            if (!startTime) startTime = timestamp;
            const progress = timestamp - startTime;
            const percentage = Math.min(progress / duration, 1);

            // Easing function (easeOutExpo)
            const ease = (t: number) => t === 1 ? 1 : 1 - Math.pow(2, -10 * t);

            setCount(Math.floor(end * ease(percentage)));

            if (progress < duration) {
                animationFrame = requestAnimationFrame(animate);
            } else {
                setCount(end);
            }
        };

        animationFrame = requestAnimationFrame(animate);

        return () => cancelAnimationFrame(animationFrame);
    }, [end, duration]);

    return count;
};
