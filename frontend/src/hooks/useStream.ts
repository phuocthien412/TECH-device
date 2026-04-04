import { useEffect, useRef } from 'react';

/**
 * A custom hook to manage a stable EventSource connection.
 * Guards against double-connections in React 18 Strict Mode.
 */
export function useStream(url: string, eventListeners: Record<string, (event: MessageEvent) => void>, options?: EventSourceInit) {
    const streamRef = useRef<EventSource | null>(null);
    const connectingRef = useRef(false);

    useEffect(() => {
        if (connectingRef.current || streamRef.current) return;
        connectingRef.current = true;

        const source = new EventSource(url, options);
        streamRef.current = source;

        Object.entries(eventListeners).forEach(([type, handler]) => {
            source.addEventListener(type, handler as EventListener);
        });

        source.onerror = () => {
            // Reconnection is handled by the browser
        };

        return () => {
            if (source) {
                Object.entries(eventListeners).forEach(([type, handler]) => {
                    source.removeEventListener(type, handler as EventListener);
                });
                source.close();
                if (streamRef.current === source) streamRef.current = null;
                connectingRef.current = false;
            }
        };
    }, [url]); // Only reconnect if URL changes
}
