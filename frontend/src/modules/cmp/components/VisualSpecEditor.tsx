import React, { useState, useEffect, useRef } from 'react';
import {
    Plus,
    Trash2,
    GripVertical,
    Move,
    ChevronDown,
    ChevronRight,
    Minimize2,
    Maximize2,
    Undo2,
    RotateCcw,
} from 'lucide-react';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent, DragOverlay, defaultDropAnimationSideEffects, type DropAnimation, type DragStartEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useTranslation } from 'react-i18next';
import { useConfirmPopup } from '../../../components/common/ConfirmPopup';
import Card from '../../../components/ui/Card';
import '../../../styles/visual-spec-editor.css';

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

// --- Components ---

const SortableCategory = ({ id, children, isDragging }: { id: string; children: React.ReactNode; isDragging?: boolean }) => {
    const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.3 : 1,
    };

    return (
        <div ref={setNodeRef} style={style} className="visual-spec-category-wrapper">
            <div className="visual-spec-category-row">
                <button type="button" {...attributes} {...listeners} className="visual-spec-drag-handle" title="Drag">
                    <GripVertical size={18} />
                </button>
                <div className="visual-spec-category-content">{children}</div>
            </div>
        </div>
    );
};

const SortableAttribute = ({ id, children, isDragging }: { id: string; children: React.ReactNode; isDragging?: boolean }) => {
    const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.3 : 1,
    };

    return (
        <div ref={setNodeRef} style={style} className="visual-spec-attr-card">
            <button type="button" {...attributes} {...listeners} className="visual-spec-drag-handle" title="Drag">
                <GripVertical size={16} />
            </button>
            <div className="visual-spec-attr-content">{children}</div>
        </div>
    );
};

// --- Overlay Components ---

const CategoryOverlay = ({ category }: { category: any }) => (
    <div className="visual-spec-overlay-card">
        <div className="visual-spec-overlay-header">
            <div className="visual-spec-overlay-title">
                <Move size={16} />
                <span>{category.category || 'Untitled Category'}</span>
            </div>
            <span className="visual-spec-badge">{category.attributes?.length || 0}</span>
        </div>
    </div>
);

const AttributeOverlay = ({ attr }: { attr: any }) => (
    <div className="visual-spec-overlay-attr">
        <Move size={16} />
        <input className="visual-spec-input" value={attr.key} disabled />
        <div className="visual-spec-separator" />
        <input className="visual-spec-input" value={attr.value} disabled />
    </div>
);

// --- Main Component ---

interface VisualSpecEditorProps {
    data: any;
    onChange: (data: any) => void;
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
    const { t } = useTranslation();
    const { confirmDelete } = useConfirmPopup();
    const [activeId, setActiveId] = useState<string | null>(null);
    const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set());
    const screens = useBreakpoints();

    // History Management
    const [history, setHistory] = useState<any[]>([]);
    const initialDataRef = useRef<any | null>(null);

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

    const handleChange = (newData: any) => {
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
        const allIds = (data.specifications || []).map((s: any) => s._id);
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

        const specs = [...(data.specifications || [])];

        const oldCatIndex = specs.findIndex((item: any) => item._id === active.id);
        if (oldCatIndex !== -1) {
            let newCatIndex = specs.findIndex((item: any) => item._id === over.id);

            if (newCatIndex === -1) {
                specs.forEach((cat: any, index: number) => {
                    if (cat.attributes && cat.attributes.some((attr: any) => attr._id === over.id)) {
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
            const aIdx = (cat.attributes || []).findIndex((a: any) => a._id === active.id);
            if (aIdx !== -1) {
                sourceCatIndex = cIdx;
                sourceAttrIndex = aIdx;
            }
        });

        if (sourceCatIndex !== -1) {
            let targetCatIndex = -1;
            let targetAttrIndex = -1;

            specs.forEach((cat, cIdx) => {
                const aIdx = (cat.attributes || []).findIndex((a: any) => a._id === over.id);
                if (aIdx !== -1) {
                    targetCatIndex = cIdx;
                    targetAttrIndex = aIdx;
                }
            });

            if (targetCatIndex !== -1 && sourceCatIndex === targetCatIndex) {
                const cat = { ...specs[sourceCatIndex] };
                cat.attributes = arrayMove(cat.attributes, sourceAttrIndex, targetAttrIndex);
                specs[sourceCatIndex] = cat;
                onChange({ ...data, specifications: specs });
            } else if (targetCatIndex !== -1 && sourceCatIndex !== targetCatIndex) {
                const newSpecs = [...specs];
                const [movedAttribute] = newSpecs[sourceCatIndex].attributes.splice(sourceAttrIndex, 1);

                if (!newSpecs[targetCatIndex].attributes) newSpecs[targetCatIndex].attributes = [];
                if (targetAttrIndex !== -1) {
                    newSpecs[targetCatIndex].attributes.splice(targetAttrIndex, 0, movedAttribute);
                } else {
                    newSpecs[targetCatIndex].attributes.push(movedAttribute);
                }
                onChange({ ...data, specifications: newSpecs });
            } else if (targetCatIndex === -1) {
                const targetCategory = specs.find((cat: any) => cat._id === over.id);
                if (targetCategory) {
                    const newSpecs = [...specs];
                    const [movedAttribute] = newSpecs[sourceCatIndex].attributes.splice(sourceAttrIndex, 1);
                    const targetCatIdx = newSpecs.findIndex((cat) => cat._id === over.id);
                    if (!newSpecs[targetCatIdx].attributes) newSpecs[targetCatIdx].attributes = [];
                    newSpecs[targetCatIdx].attributes.push(movedAttribute);
                    onChange({ ...data, specifications: newSpecs });
                }
            }
        }
    };

    const handleGeneralInfoChange = (_: any, allValues: any) => {
        handleChange({ ...data, general_info: allValues });
    };

    const updateSpecs = (newSpecs: any[]) => {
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

        const category = (data.specifications || []).find((s: any) => s._id === activeId);
        if (category) return { type: 'category', data: category };

        for (const cat of data.specifications || []) {
            const attr = (cat.attributes || []).find((a: any) => a._id === activeId);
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
            <Card title={mode === 'flat' ? t('cmp.device_detail.display_attributes') || "Display Attributes" : "General Information"} tone="borderless" className="visual-spec-card">
                <div className="visual-spec-general">
                    {Object.entries(data.general_info || {})
                        .filter(([key]) => !['brand', 'category'].includes(key.toLowerCase()))
                        .map(([key, value]) => (
                            <div key={key} className="visual-spec-general-row">
                                <input
                                    className="visual-spec-input visual-spec-key"
                                    value={key}
                                    onChange={(e) => {
                                        const newInfo = { ...data.general_info };
                                        const val = newInfo[key];
                                        delete newInfo[key];
                                        newInfo[e.target.value] = val;
                                        handleGeneralInfoChange(null, newInfo);
                                    }}
                                    placeholder="Field Name"
                                />
                                <textarea
                                    className="visual-spec-textarea"
                                    value={value as string}
                                    onChange={(e) => {
                                        const newInfo = { ...data.general_info };
                                        newInfo[key] = e.target.value;
                                        handleGeneralInfoChange(null, newInfo);
                                    }}
                                    placeholder="Value"
                                    rows={1}
                                />
                                <button
                                    type="button"
                                    className="ui-button ui-button-ghost ui-button-danger"
                                    onClick={() => {
                                        confirmDelete({
                                            title: t('common.confirm_delete', 'Delete Confirmation'),
                                            content: t('cmp.editor.delete_field_confirm', {
                                                name: key,
                                                defaultValue: `Are you sure you want to delete the field "${key}"?`,
                                            }),
                                            onConfirm: () => {
                                                const newInfo = { ...data.general_info };
                                                delete newInfo[key];
                                                handleGeneralInfoChange(null, newInfo);
                                            },
                                        });
                                    }}
                                >
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        ))}
                    <button
                        type="button"
                        className="ui-button ui-button-outline visual-spec-add"
                        onClick={() => {
                            const newInfo = { ...data.general_info, '': '' };
                            handleGeneralInfoChange(null, newInfo);
                        }}
                    >
                        <Plus size={16} />
                        Add Field
                    </button>
                </div>
            </Card>

            {mode === 'full' && (
                <>
                    <div className={`visual-spec-toolbar ${screens.md ? 'is-row' : 'is-column'}`}>
                        <div className="visual-spec-toolbar-left">
                            <h3 className="visual-spec-title">Specifications</h3>
                            <div className="visual-spec-toolbar-actions">
                                <button type="button" className="ui-button ui-button-ghost" onClick={handleCollapseAll} title="Collapse All">
                                    <Minimize2 size={16} />
                                </button>
                                <button type="button" className="ui-button ui-button-ghost" onClick={handleExpandAll} title="Expand All">
                                    <Maximize2 size={16} />
                                </button>
                                <span className="visual-spec-divider" />
                                <button
                                    type="button"
                                    className="ui-button ui-button-ghost"
                                    onClick={handleUndo}
                                    disabled={history.length === 0}
                                    title="Undo"
                                >
                                    <Undo2 size={16} />
                                </button>
                                <button type="button" className="ui-button ui-button-ghost ui-button-danger" onClick={handleReset} title="Reset to Initial">
                                    <RotateCcw size={16} />
                                </button>
                            </div>
                        </div>
                        <button
                            type="button"
                            className="ui-button ui-button-primary"
                            onClick={() => {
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
                        >
                            <Plus size={16} />
                            Add Category
                        </button>
                    </div>

                    <DndContext
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragStart={handleDragStart}
                        onDragEnd={handleDragEnd}
                    >
                        {/* Sortable Context Logic - Keep existing */}
                        <SortableContext items={(data.specifications || []).map((s: any) => s._id)} strategy={verticalListSortingStrategy}>
                            {(data.specifications || []).map((spec: any, index: number) => {
                                const isCollapsed = collapsedCategories.has(spec._id);
                                const visibleAttributes = (spec.attributes || [])
                                    .map((attr: SpecAttribute, originalIndex: number): VisibleAttribute => ({ attr, originalIndex }))
                                    .filter(({ attr }: VisibleAttribute) => !isHiddenSpecKey(attr.key));
                                return (
                                    <SortableCategory key={spec._id} id={spec._id} isDragging={activeId === spec._id}>
                                        <Card
                                            title={
                                                <div className="visual-spec-category-header">
                                                    <button
                                                        type="button"
                                                        className="ui-button ui-button-ghost"
                                                        onClick={() => toggleCollapse(spec._id)}
                                                    >
                                                        {isCollapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
                                                    </button>
                                                    <input
                                                        value={spec.category}
                                                        onChange={(e) => {
                                                            const newSpecs = [...data.specifications];
                                                            newSpecs[index].category = e.target.value;
                                                            updateSpecs(newSpecs);
                                                        }}
                                                        className="visual-spec-input visual-spec-category-input"
                                                        placeholder="Category Name"
                                                        onClick={(e) => e.stopPropagation()}
                                                    />
                                                    {isCollapsed && (
                                                        <span className="visual-spec-badge">{visibleAttributes.length}</span>
                                                    )}
                                                </div>
                                            }
                                            extra={
                                                <button
                                                    type="button"
                                                    className="ui-button ui-button-ghost ui-button-danger"
                                                    onClick={() => {
                                                        confirmDelete({
                                                            title: t('common.confirm_delete', 'Delete Confirmation'),
                                                            content: t('cmp.editor.delete_category_confirm', {
                                                                name: spec.category,
                                                                defaultValue: `Are you sure you want to delete the category "${spec.category}" and all its attributes?`,
                                                            }),
                                                            onConfirm: () => {
                                                                const newSpecs = data.specifications.filter((_: any, i: number) => i !== index);
                                                                updateSpecs(newSpecs);
                                                            },
                                                        });
                                                    }}
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            }
                                            className="visual-spec-category-card"
                                        >
                                            {!isCollapsed && (
                                                <>
                                                    <SortableContext
                                                        items={visibleAttributes
                                                            .map(({ attr }: VisibleAttribute) => attr._id)
                                                            .filter((id: string | undefined): id is string => Boolean(id))}
                                                        strategy={verticalListSortingStrategy}
                                                    >
                                                        <div className="visual-spec-attr-list">
                                                            {visibleAttributes.map(({ attr, originalIndex }: VisibleAttribute) => (
                                                                <SortableAttribute
                                                                    key={attr._id || `${spec._id}-${originalIndex}`}
                                                                    id={attr._id || `${spec._id}-${originalIndex}`}
                                                                    isDragging={activeId === attr._id}
                                                                >
                                                                    <div className="visual-spec-attr-fields">
                                                                        <input
                                                                            placeholder="Key"
                                                                            value={attr.key}
                                                                            onChange={(e) => {
                                                                                const newSpecs = [...data.specifications];
                                                                                newSpecs[index].attributes[originalIndex].key = e.target.value;
                                                                                updateSpecs(newSpecs);
                                                                            }}
                                                                            className="visual-spec-input"
                                                                        />
                                                                        <div className="visual-spec-separator" />
                                                                        <textarea
                                                                            placeholder="Value"
                                                                            value={attr.value}
                                                                            onChange={(e) => {
                                                                                const newSpecs = [...data.specifications];
                                                                                newSpecs[index].attributes[originalIndex].value = e.target.value;
                                                                                updateSpecs(newSpecs);
                                                                            }}
                                                                            className="visual-spec-textarea"
                                                                            rows={1}
                                                                        />
                                                                    </div>
                                                                    <button
                                                                        type="button"
                                                                        className="ui-button ui-button-ghost ui-button-danger"
                                                                        onClick={() => {
                                                                            confirmDelete({
                                                                                title: t('common.confirm_delete', 'Delete Confirmation'),
                                                                                content: t('cmp.editor.delete_attribute_confirm', {
                                                                                    name: attr.key,
                                                                                    defaultValue: `Are you sure you want to delete the attribute "${attr.key}"?`,
                                                                                }),
                                                                                onConfirm: () => {
                                                                                    const newSpecs = [...data.specifications];
                                                                                    newSpecs[index].attributes = newSpecs[index].attributes.filter(
                                                                                        (_: any, i: number) => i !== originalIndex,
                                                                                    );
                                                                                    updateSpecs(newSpecs);
                                                                                },
                                                                            });
                                                                        }}
                                                                    >
                                                                        <Trash2 size={16} />
                                                                    </button>
                                                                </SortableAttribute>
                                                            ))}
                                                        </div>
                                                    </SortableContext>

                                                    <button
                                                        type="button"
                                                        className="ui-button ui-button-outline visual-spec-add-attr"
                                                        onClick={() => {
                                                            const newSpecs = [...data.specifications];
                                                            if (!newSpecs[index].attributes) newSpecs[index].attributes = [];
                                                            newSpecs[index].attributes.push({
                                                                _id: generateUUID(),
                                                                key: '',
                                                                value: '',
                                                            });
                                                            updateSpecs(newSpecs);
                                                        }}
                                                    >
                                                        <Plus size={16} />
                                                        Add Attribute
                                                    </button>
                                                </>
                                            )}
                                        </Card>
                                    </SortableCategory>
                                );
                            })}
                        </SortableContext>

                        <DragOverlay dropAnimation={dropAnimation}>
                            {activeItem ? (
                                activeItem.type === 'category' ? (
                                    <CategoryOverlay category={activeItem.data} />
                                ) : (
                                    <AttributeOverlay attr={activeItem.data} />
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
