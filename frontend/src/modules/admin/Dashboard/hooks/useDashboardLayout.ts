import { useState, useEffect } from 'react';

export type WidgetId = 
    | 'device-growth' 
    | 'brand-status' 
    | 'category-status' 
    | 'cpu-usage' 
    | 'memory-usage' 
    | 'trend-chart' 
    | 'recent-devices' 
    | 'taxonomy-snapshot';

export interface WidgetConfig {
    id: WidgetId;
    visible: boolean;
    colSpan: number; // 1 to 12 based on a 12-column grid
    defaultSpan: number;
}

export const DEFAULT_LAYOUT: WidgetConfig[] = [
    { id: 'device-growth', visible: true, colSpan: 12, defaultSpan: 12 },
    { id: 'brand-status', visible: true, colSpan: 6, defaultSpan: 6 },
    { id: 'category-status', visible: true, colSpan: 6, defaultSpan: 6 },
    { id: 'cpu-usage', visible: true, colSpan: 4, defaultSpan: 4 },
    { id: 'memory-usage', visible: true, colSpan: 4, defaultSpan: 4 },
    { id: 'trend-chart', visible: true, colSpan: 4, defaultSpan: 4 },
    { id: 'recent-devices', visible: true, colSpan: 7, defaultSpan: 7 },
    { id: 'taxonomy-snapshot', visible: true, colSpan: 5, defaultSpan: 5 },
];

export function useDashboardLayout() {
    const [layout, setLayout] = useState<WidgetConfig[]>(() => {
        const stored = localStorage.getItem('admin_dashboard_layout');
        if (stored) {
            try {
                const parsed = JSON.parse(stored);
                const merged = [...parsed];
                // Ensure all default widgets exist in case of new additions
                DEFAULT_LAYOUT.forEach(defaultWidget => {
                    if (!merged.find(w => w.id === defaultWidget.id)) {
                        merged.push(defaultWidget);
                    }
                });
                return merged;
            } catch (e) {
                return DEFAULT_LAYOUT;
            }
        }
        return DEFAULT_LAYOUT;
    });

    useEffect(() => {
        localStorage.setItem('admin_dashboard_layout', JSON.stringify(layout));
    }, [layout]);

    const reorderWidgets = (activeId: string, overId: string) => {
        setLayout((prev) => {
            const oldIndex = prev.findIndex((w) => w.id === activeId);
            const newIndex = prev.findIndex((w) => w.id === overId);
            
            if (oldIndex !== -1 && newIndex !== -1) {
                const newLayout = [...prev];
                const [removed] = newLayout.splice(oldIndex, 1);
                newLayout.splice(newIndex, 0, removed);
                return newLayout;
            }
            return prev;
        });
    };

    const toggleWidgetVisibility = (id: WidgetId) => {
        setLayout((prev) => 
            prev.map(w => w.id === id ? { ...w, visible: !w.visible } : w)
        );
    };

    const resetLayout = () => {
        setLayout(DEFAULT_LAYOUT);
    };

    return { layout, reorderWidgets, toggleWidgetVisibility, resetLayout };
}
