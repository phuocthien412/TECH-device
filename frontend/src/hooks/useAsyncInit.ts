import { useEffect, useRef } from 'react';

/**
 * A custom hook to execute an asynchronous initialization function exactly once.
 * This is particularly useful in React 18 Strict Mode to prevent duplicate 
 * API calls during the double-mount component lifecycle phase in development.
 * 
 * @param callback The asynchronous function to execute on initial mount.
 * @param trigger Optional dependency array. If provided, the callback will only
 *                re-run if the dependencies change AND the initialization is reset.
 */
export function useAsyncInit(callback: () => Promise<void>, deps: unknown[] = []) {
    const initializedRef = useRef(false);

    useEffect(() => {
        if (!initializedRef.current) {
            initializedRef.current = true;
            void callback();
        }
    }, deps);
}
