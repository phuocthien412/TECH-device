import React, { useState, useEffect, useRef } from 'react';

import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent, DragOverlay, defaultDropAnimationSideEffects, type DropAnimation, type DragStartEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useConfirmPopup } from '../../../../components/common/ConfirmPopup';
import { CategoryOverlay, AttributeOverlay } from './VisualSpecSortables';
import { VisualSpecGeneralCard } from './VisualSpecGeneralCard';
import { VisualSpecToolbar } from './VisualSpecToolbar';
import { VisualSpecCategoryCard } from './VisualSpecCategoryCard';
import '../../../../styles/admin/cmp/visual-spec-editor.css';

type Breakpoints = {
    sm: boolean;
    md: boolean;
};

const useBreakpoints = (): Breakpoints => {
    const [state, setState] = useState<Breakpoints>({
        sm: false,
        md: false,
    });

    useEffect(() => {
        const smQuery = window.matchMedia('(min-width: 576px)');
        const mdQuery = window.matchMedia('(min-width: 768px)');

        const update = () => {
            setState({
                sm: smQuery.matches,
                md: mdQuery.matches,
            });
        };

        update();

        smQuery.addEventListener?.('change', update);
        mdQuery.addEventListener?.('change', update);

        return () => {
            smQuery.removeEventListener?.('change', update);
            mdQuery.removeEventListener?.('change', update);
        };
    }, []);

    return state;
};

// --- Main Component ---

import type { DeviceRawData } from '../../../../types/device';

interface VisualSpecEditorProps {
    data: DeviceRawData;
    onChange: (data: DeviceRawData) => void;
    mode?: 'full' | 'flat';
}

type SpecAttribute = {
    _id?: string;
    key: string;
    value: string;
};

type VisibleAttribute = {
    attr: SpecAttribute;
    originalIndex: number;
};

const VisualSpecEditor: React.FC<VisualSpecEditorProps> = ({ data, onChange, mode = 'full' }) => {
    const { confirmDelete } = useConfirmPopup();
    const [activeId, setActiveId] = useState<string | null>(null);
    const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set());
    const screens = useBreakpoints();

    // History Management
    const [history, setHistory] = useState<DeviceRawData[]>([]);
    const initialDataRef = useRef<DeviceRawData | null>(null);

    useEffect(() => {
        if (data && !initialDataRef.current) {
            initialDataRef.current = JSON.parse(JSON.stringify(data));
        }
    }, [data]);

    const addToHistory = () => {
        setHistory((prev) => [...prev, JSON.parse(JSON.stringify(data))]);
    };

    const handleUndo = () => {
        if (history.length === 0) return;
        const previous = history[history.length - 1];
        const newHistory = history.slice(0, -1);
        setHistory(newHistory);
        onChange(previous);
    };

    const handleReset = () => {
        if (initialDataRef.current) {
            addToHistory();
            onChange(initialDataRef.current);
        }
    };

    const handleChange = (newData: DeviceRawData) => {
        addToHistory();
        onChange(newData);
    };

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8,
            },
        }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
    );

    const toggleCollapse = (id: string) => {
        const newSet = new Set(collapsedCategories);
        if (newSet.has(id)) {
            newSet.delete(id);
        } else {
            newSet.add(id);
        }
        setCollapsedCategories(newSet);
    };

    const handleCollapseAll = () => {
        const allIds = (data?.specifications || []).map((s) => s._id).filter((id): id is string => !!id);
        setCollapsedCategories(new Set(allIds));
    };

    const handleExpandAll = () => {
        setCollapsedCategories(new Set());
    };

    const generateUUID = () => {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) {
            return crypto.randomUUID();
        }
        return `uuid-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    };

    const handleDragStart = (event: DragStartEvent) => {
        setActiveId(event.active.id as string);
    };

    const handleDragEnd = (event: DragEndEvent) => {
        setActiveId(null);
        const { active, over } = event;
        if (!over || active.id === over.id) return;

        const specs = [...(data?.specifications || [])];

        const oldCatIndex = specs.findIndex((item) => item._id === active.id);
        if (oldCatIndex !== -1) {
            let newCatIndex = specs.findIndex((item) => item._id === over.id);

            if (newCatIndex === -1) {
                specs.forEach((cat, index) => {
                    if (cat.attributes && cat.attributes.some((attr) => attr._id === over.id)) {
                        newCatIndex = index;
                    }
                });
            }

            if (newCatIndex !== -1) {
                const newSpecs = arrayMove(specs, oldCatIndex, newCatIndex);
                onChange({ ...data, specifications: newSpecs });
            }
            return;
        }

        let sourceCatIndex = -1;
        let sourceAttrIndex = -1;

        specs.forEach((cat, cIdx) => {
            const aIdx = (cat.attributes || []).findIndex((a: SpecAttribute) => a._id === active.id);
            if (aIdx !== -1) {
                sourceCatIndex = cIdx;
                sourceAttrIndex = aIdx;
            }
        });

        if (sourceCatIndex !== -1) {
            let targetCatIndex = -1;
            let targetAttrIndex = -1;

            specs.forEach((cat, cIdx) => {
                const aIdx = (cat.attributes || []).findIndex((a: SpecAttribute) => a._id === over.id);
                if (aIdx !== -1) {
                    targetCatIndex = cIdx;
                    targetAttrIndex = aIdx;
                }
            });

            if (targetCatIndex !== -1 && sourceCatIndex === targetCatIndex) {
                const cat = { ...specs[sourceCatIndex] };
                cat.attributes = arrayMove(cat.attributes || [], sourceAttrIndex, targetAttrIndex);
                specs[sourceCatIndex] = cat;
                onChange({ ...data, specifications: specs });
            } else if (targetCatIndex !== -1 && sourceCatIndex !== targetCatIndex) {
                const newSpecs = [...specs];
                const [movedAttribute] = newSpecs[sourceCatIndex].attributes!.splice(sourceAttrIndex, 1);

                if (!newSpecs[targetCatIndex].attributes) newSpecs[targetCatIndex].attributes = [];
                if (targetAttrIndex !== -1) {
                    newSpecs[targetCatIndex].attributes!.splice(targetAttrIndex, 0, movedAttribute);
                } else {
                    newSpecs[targetCatIndex].attributes!.push(movedAttribute);
                }
                onChange({ ...data, specifications: newSpecs });
            } else if (targetCatIndex === -1) {
                const targetCategory = specs.find((cat) => cat._id === over.id);
                if (targetCategory) {
                    const newSpecs = [...specs];
                    const [movedAttribute] = newSpecs[sourceCatIndex].attributes!.splice(sourceAttrIndex, 1);
                    const targetCatIdx = newSpecs.findIndex((cat) => cat._id === over.id);
                    if (!newSpecs[targetCatIdx].attributes) newSpecs[targetCatIdx].attributes = [];
                    newSpecs[targetCatIdx].attributes.push(movedAttribute);
                    onChange({ ...data, specifications: newSpecs });
                }
            }
        }
    };

    const handleGeneralInfoChange = (_: unknown, allValues: Record<string, string>) => {
        handleChange({ ...data, general_info: allValues });
    };

    const updateSpecs = (newSpecs: Required<DeviceRawData>['specifications']) => {
        handleChange({ ...data, specifications: newSpecs });
    };

    const isHiddenSpecKey = (key: unknown) => {
        if (typeof key !== 'string') return false;
        const normalized = key.trim().toLowerCase();
        return (
            normalized === 'note' ||
            normalized === 'status' ||
            normalized === 'brand' ||
            normalized === 'category' ||
            normalized === 'service start date' ||
            normalized === 'service end date' ||
            normalized === 'service_start_date' ||
            normalized === 'service_end_date'
        );
    };

    const getActiveItemData = () => {
        if (!activeId) return null;

        const category = (data?.specifications || []).find((s) => s._id === activeId);
        if (category) return { type: 'category', data: category };

        for (const cat of data?.specifications || []) {
            const attr = (cat.attributes || []).find((a) => a._id === activeId);
            if (attr) return { type: 'attribute', data: attr };
        }
        return null;
    };

    const activeItem = getActiveItemData();

    const dropAnimation: DropAnimation = {
        sideEffects: defaultDropAnimationSideEffects({
            styles: {
                active: {
                    opacity: '0.3',
                },
            },
        }),
    };

    return (
        <div>
            <VisualSpecGeneralCard
                data={data}
                mode={mode}
                onGeneralInfoChange={handleGeneralInfoChange}
                onConfirmDelete={confirmDelete}
            />

            {mode === 'full' && (
                <>
                    <VisualSpecToolbar
                        isColumnMode={!screens.md}
                        onCollapseAll={handleCollapseAll}
                        onExpandAll={handleExpandAll}
                        onUndo={handleUndo}
                        onReset={handleReset}
                        canUndo={history.length > 0}
                        onAddCategory={() => {
                            const newSpecs = [
                                ...(data.specifications || []),
                                {
                                    _id: generateUUID(),
                                    category: 'New Category',
                                    attributes: [],
                                },
                            ];
                            updateSpecs(newSpecs);
                        }}
                    />

                    <DndContext
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragStart={handleDragStart}
                        onDragEnd={handleDragEnd}
                    >
                        {/* Sortable Context Logic - Keep existing */}
                        <SortableContext items={(data.specifications || []).map((s) => s._id).filter((id): id is string => !!id)} strategy={verticalListSortingStrategy}>
                            {(data.specifications || []).map((spec, index: number) => {
                                const isCollapsed = collapsedCategories.has(spec._id || '');
                                const visibleAttributes = (spec.attributes || [])
                                    .map((attr: SpecAttribute, originalIndex: number): VisibleAttribute => ({ attr, originalIndex }))
                                    .filter(({ attr }: VisibleAttribute) => !isHiddenSpecKey(attr.key));
                                return (
                                    <VisualSpecCategoryCard
                                        key={spec._id}
                                        spec={spec}
                                        index={index}
                                        isCollapsed={isCollapsed}
                                        activeId={activeId}
                                        visibleAttributes={visibleAttributes}
                                        data={data}
                                        onToggleCollapse={toggleCollapse}
                                        onUpdateSpecs={updateSpecs}
                                        onConfirmDelete={confirmDelete}
                                        onGenerateUUID={generateUUID}
                                    />
                                );
                            })}
                        </SortableContext>

                        <DragOverlay dropAnimation={dropAnimation}>
                            {activeItem ? (
                                activeItem.type === 'category' ? (
                                    <CategoryOverlay category={activeItem.data as NonNullable<DeviceRawData['specifications']>[number]} />
                                ) : (
                                    <AttributeOverlay attr={activeItem.data as SpecAttribute} />
                                )
                            ) : null}
                        </DragOverlay>
                    </DndContext>
                </>
            )}
        </div>
    );
};

export default VisualSpecEditor;
