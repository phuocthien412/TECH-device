import React, { useState, useEffect, useRef } from 'react';
import { Input, Button, Card, Typography, Space, Badge, Tooltip, Divider, Grid } from 'antd';
import { PlusOutlined, DeleteOutlined, HolderOutlined, DragOutlined, DownOutlined, RightOutlined, CompressOutlined, ExpandOutlined, UndoOutlined, ReloadOutlined } from '@ant-design/icons';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent, DragOverlay, defaultDropAnimationSideEffects, type DropAnimation, type DragStartEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useTranslation } from 'react-i18next';
import { useConfirmPopup } from '../../../components/common/ConfirmPopup';

const { Title, Text } = Typography;

// --- Components ---

const SortableCategory = ({ id, children, isDragging }: any) => {
    const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        marginBottom: 16,
        opacity: isDragging ? 0.3 : 1,
    };

    return (
        <div ref={setNodeRef} style={style}>
            <div style={{ display: 'flex', alignItems: 'flex-start' }}>
                <div {...attributes} {...listeners} style={{ cursor: 'grab', marginRight: 12, marginTop: 16 }}>
                    <HolderOutlined style={{ fontSize: 20, color: '#999' }} />
                </div>
                <div style={{ flex: 1 }}>{children}</div>
            </div>
        </div>
    );
};

const SortableAttribute = ({ id, children, isDragging }: { id: string, children: React.ReactNode, isDragging?: boolean }) => {
    const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        // marginBottom: 8, // Handled by Row gutter
        display: 'flex',
        alignItems: 'center',
        background: '#fff',
        padding: '12px',
        border: '1px solid #f0f0f0',
        borderRadius: '8px',
        opacity: isDragging ? 0.3 : 1,
    };

    return (
        <div ref={setNodeRef} style={style}>
            <div {...attributes} {...listeners} style={{ cursor: 'grab', marginRight: 12, display: 'flex', alignItems: 'center' }}>
                <HolderOutlined style={{ color: '#bbb' }} />
            </div>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', flexFlow: 'row nowrap' }}>{children}</div>
        </div>
    );
};

// --- Overlay Components ---

const CategoryOverlay = ({ category }: { category: any }) => (
    <Card
        size="small"
        style={{
            width: 400,
            boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
            cursor: 'grabbing',
            borderRadius: '8px',
            border: '1px solid #1890ff'
        }}
    >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Space>
                <DragOutlined style={{ color: '#1890ff' }} />
                <Text strong style={{ fontSize: 16 }}>{category.category || "Untitled Category"}</Text>
            </Space>
            <Badge count={category.attributes?.length || 0} style={{ backgroundColor: '#52c41a' }} />
        </div>
    </Card>
);

const AttributeOverlay = ({ attr }: { attr: any }) => (
    <div style={{
        display: 'flex',
        alignItems: 'center',
        background: '#fff',
        padding: '12px',
        border: '1px solid #1890ff',
        borderRadius: '8px',
        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
        width: '100%',
        maxWidth: 600
    }}>
        <DragOutlined style={{ color: '#1890ff', marginRight: 12 }} />
        <Input value={attr.key} style={{ width: '30%', marginRight: 8 }} disabled />
        <div style={{ width: 1, height: 20, background: '#eee', marginRight: 8 }} />
        <Input value={attr.value} style={{ flex: 1 }} disabled />
    </div>
);

// --- Main Component ---

interface VisualSpecEditorProps {
    data: any;
    onChange: (data: any) => void;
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

const VisualSpecEditor: React.FC<VisualSpecEditorProps> = ({ data, onChange }) => {
    const { t } = useTranslation();
    const { confirmDelete } = useConfirmPopup();
    const [activeId, setActiveId] = useState<string | null>(null);
    const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set());
    const screens = Grid.useBreakpoint();

    // History Management
    const [history, setHistory] = useState<any[]>([]);
    const initialDataRef = useRef<any | null>(null);

    useEffect(() => {
        if (data && !initialDataRef.current) {
            initialDataRef.current = JSON.parse(JSON.stringify(data));
        }
    }, [data]);

    const addToHistory = () => {
        setHistory(prev => [...prev, JSON.parse(JSON.stringify(data))]);
    };

    const handleUndo = () => {
        if (history.length === 0) return;
        const previous = history[history.length - 1];
        const newHistory = history.slice(0, -1);
        setHistory(newHistory);
        onChange(previous); // This might trigger addToHistory if we are not careful. 
    };

    const handleReset = () => {
        if (initialDataRef.current) {
            addToHistory();
            onChange(initialDataRef.current);
        }
    };

    // Wrapper for all changes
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
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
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

    const handleDragStart = (event: DragStartEvent) => {
        setActiveId(event.active.id as string);
    };

    const handleDragEnd = (event: DragEndEvent) => {
        setActiveId(null);
        const { active, over } = event;
        if (!over || active.id === over.id) return;

        const specs = [...(data.specifications || [])];

        // 1. Check if it's a Category Drag
        const oldCatIndex = specs.findIndex((item: any) => item._id === active.id);
        if (oldCatIndex !== -1) {
            let newCatIndex = specs.findIndex((item: any) => item._id === over.id);

            // If over is not a category, check if it's an attribute inside a category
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

        // 2. Check if it's an Attribute Drag
        let sourceCatIndex = -1;
        let sourceAttrIndex = -1;

        // Find source attribute
        specs.forEach((cat, cIdx) => {
            const aIdx = (cat.attributes || []).findIndex((a: any) => a._id === active.id);
            if (aIdx !== -1) {
                sourceCatIndex = cIdx;
                sourceAttrIndex = aIdx;
            }
        });

        if (sourceCatIndex !== -1) {
            // Find target attribute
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
                // Reorder within the same category
                const cat = { ...specs[sourceCatIndex] };
                cat.attributes = arrayMove(cat.attributes, sourceAttrIndex, targetAttrIndex);
                specs[sourceCatIndex] = cat;
                onChange({ ...data, specifications: specs });
            } else if (targetCatIndex !== -1 && sourceCatIndex !== targetCatIndex) {
                // Move attribute to a different category
                const newSpecs = [...specs];
                const [movedAttribute] = newSpecs[sourceCatIndex].attributes.splice(sourceAttrIndex, 1);

                // Insert into target category at targetAttrIndex, or at the end if targetAttrIndex is -1 (meaning over.id was a category)
                if (!newSpecs[targetCatIndex].attributes) newSpecs[targetCatIndex].attributes = [];
                if (targetAttrIndex !== -1) {
                    newSpecs[targetCatIndex].attributes.splice(targetAttrIndex, 0, movedAttribute);
                } else {
                    newSpecs[targetCatIndex].attributes.push(movedAttribute);
                }
                onChange({ ...data, specifications: newSpecs });
            } else if (targetCatIndex === -1) {
                // Dragging attribute over a category itself (not an attribute within it)
                const targetCategory = specs.find((cat: any) => cat._id === over.id);
                if (targetCategory) {
                    const newSpecs = [...specs];
                    const [movedAttribute] = newSpecs[sourceCatIndex].attributes.splice(sourceAttrIndex, 1);
                    const targetCatIdx = newSpecs.findIndex(cat => cat._id === over.id);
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
        return normalized === 'note' || normalized === 'status';
    };

    // Helper to find the active item data
    const getActiveItemData = () => {
        if (!activeId) return null;

        // Check if it's a category
        const category = (data.specifications || []).find((s: any) => s._id === activeId);
        if (category) return { type: 'category', data: category };

        // Check if it's an attribute
        for (const cat of (data.specifications || [])) {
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
            {/* General Info Section */}
            <Card title="General Information" style={{ marginBottom: 24, borderRadius: 8 }} variant="borderless" className="shadow-sm">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {Object.entries(data.general_info || {}).map(([key, value]) => (
                        <div key={key} style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                            <Input
                                style={{ width: '30%', fontWeight: 'bold' }}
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
                            <Input.TextArea
                                style={{ flex: 1 }}
                                value={value as string}
                                onChange={(e) => {
                                    const newInfo = { ...data.general_info };
                                    newInfo[key] = e.target.value;
                                    handleGeneralInfoChange(null, newInfo);
                                }}
                                placeholder="Value"
                                autoSize={{ minRows: 1, maxRows: 10 }}
                            />
                            <Button
                                type="text"
                                danger
                                icon={<DeleteOutlined />}
                                onClick={() => {
                                    confirmDelete({
                                        title: t('common.confirm_delete', 'Delete Confirmation'),
                                        content: t('cmp.editor.delete_field_confirm', { name: key, defaultValue: `Are you sure you want to delete the field "${key}"?` }),
                                        onConfirm: () => {
                                            const newInfo = { ...data.general_info };
                                            delete newInfo[key];
                                            handleGeneralInfoChange(null, newInfo);
                                        }
                                    });
                                }}
                            />
                        </div>
                    ))}
                    <Button
                        type="dashed"
                        icon={<PlusOutlined />}
                        onClick={() => {
                            const newInfo = { ...data.general_info, "": "" };
                            handleGeneralInfoChange(null, newInfo);
                        }}
                    >
                        Add Field
                    </Button>
                </div>
            </Card>

            {/* Specifications Section */}
            <div
                style={{
                    marginBottom: 16,
                    display: 'flex',
                    flexDirection: screens.md ? 'row' : 'column',
                    alignItems: screens.md ? 'center' : 'stretch',
                    gap: 12
                }}
            >
                <Space align="center" style={{ flex: 1, minWidth: 220 }}>
                    <Title level={4} style={{ margin: 0 }}>Specifications</Title>
                    <Space>
                        <Tooltip title="Collapse All">
                            <Button icon={<CompressOutlined />} onClick={handleCollapseAll} size="small" />
                        </Tooltip>
                        <Tooltip title="Expand All">
                            <Button icon={<ExpandOutlined />} onClick={handleExpandAll} size="small" />
                        </Tooltip>
                        <Divider orientation="vertical" />
                        <Tooltip title="Undo">
                            <Button icon={<UndoOutlined />} onClick={handleUndo} disabled={history.length === 0} size="small" />
                        </Tooltip>
                        <Tooltip title="Reset to Initial">
                            <Button icon={<ReloadOutlined />} onClick={handleReset} size="small" danger />
                        </Tooltip>
                    </Space>
                </Space>
                <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    size="large"
                    onClick={() => {
                        const newSpecs = [...(data.specifications || []), {
                            _id: crypto.randomUUID(),
                            category: "New Category",
                            attributes: []
                        }];
                        updateSpecs(newSpecs);
                    }}
                    block={!screens.md}
                >
                    Add Category
                </Button>
            </div>

            <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
            >
                <SortableContext
                    items={(data.specifications || []).map((s: any) => s._id)}
                    strategy={verticalListSortingStrategy}
                >
                    {(data.specifications || []).map((spec: any, index: number) => {
                        const isCollapsed = collapsedCategories.has(spec._id);
                        const visibleAttributes = (spec.attributes || [])
                            .map((attr: SpecAttribute, originalIndex: number): VisibleAttribute => ({ attr, originalIndex }))
                            .filter(({ attr }: VisibleAttribute) => !isHiddenSpecKey(attr.key));
                        return (
                            <SortableCategory key={spec._id} id={spec._id} isDragging={activeId === spec._id}>
                                <Card
                                    size="small"
                                    title={
                                        <div style={{ display: 'flex', alignItems: 'center' }}>
                                            <Button
                                                type="text"
                                                size="small"
                                                icon={isCollapsed ? <RightOutlined /> : <DownOutlined />}
                                                onClick={() => toggleCollapse(spec._id)}
                                                style={{ marginRight: 8 }}
                                            />
                                            <Input
                                                value={spec.category}
                                                onChange={(e) => {
                                                    const newSpecs = [...data.specifications];
                                                    newSpecs[index].category = e.target.value;
                                                    updateSpecs(newSpecs);
                                                }}
                                                style={{ flex: 1, fontWeight: 'bold', fontSize: 16, minWidth: 150 }}
                                                variant="borderless"
                                                placeholder="Category Name"
                                                onClick={(e) => e.stopPropagation()}
                                            />
                                            {isCollapsed && (
                                                <Badge
                                                    count={visibleAttributes.length}
                                                    style={{ backgroundColor: '#52c41a', marginLeft: 12 }}
                                                />
                                            )}
                                        </div>
                                    }
                                    extra={
                                        <Button
                                            type="text"
                                            danger
                                            icon={<DeleteOutlined />}
                                            onClick={() => {
                                                confirmDelete({
                                                    title: t('common.confirm_delete', 'Delete Confirmation'),
                                                    content: t('cmp.editor.delete_category_confirm', { name: spec.category, defaultValue: `Are you sure you want to delete the category "${spec.category}" and all its attributes?` }),
                                                    onConfirm: () => {
                                                        const newSpecs = data.specifications.filter((_: any, i: number) => i !== index);
                                                        updateSpecs(newSpecs);
                                                    }
                                                });
                                            }}
                                        />
                                    }
                                    style={{ background: '#fafafa', borderRadius: 8, border: '1px solid #f0f0f0' }}
                                    styles={{ body: { padding: isCollapsed ? '0px' : '16px', display: isCollapsed ? 'none' : 'block' } }}
                                >
                                    {!isCollapsed && (
                                        <>
                                            <SortableContext
                                                items={visibleAttributes
                                                    .map(({ attr }: VisibleAttribute) => attr._id)
                                                    .filter((id: string | undefined): id is string => Boolean(id))}
                                                strategy={verticalListSortingStrategy}
                                            >
                                                {visibleAttributes.map(({ attr, originalIndex }: VisibleAttribute) => (
                                                    <SortableAttribute key={attr._id || `${spec._id}-${originalIndex}`} id={attr._id || `${spec._id}-${originalIndex}`} isDragging={activeId === attr._id}>
                                                        <div style={{ flex: 1, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                                            <Input
                                                                placeholder="Key"
                                                                value={attr.key}
                                                                onChange={(e) => {
                                                                    const newSpecs = [...data.specifications];
                                                                    newSpecs[index].attributes[originalIndex].key = e.target.value;
                                                                    updateSpecs(newSpecs);
                                                                }}
                                                                style={{ flex: '1 1 120px', fontWeight: 500 }}
                                                                variant="borderless"
                                                            />
                                                            <div style={{ width: 1, background: '#eee', alignSelf: 'stretch' }} />
                                                            <Input.TextArea
                                                                placeholder="Value"
                                                                value={attr.value}
                                                                onChange={(e) => {
                                                                    const newSpecs = [...data.specifications];
                                                                    newSpecs[index].attributes[originalIndex].value = e.target.value;
                                                                    updateSpecs(newSpecs);
                                                                }}
                                                                style={{ flex: '2 1 200px', resize: 'vertical' }}
                                                                autoSize={{ minRows: 1, maxRows: 6 }}
                                                                variant="borderless"
                                                            />
                                                        </div>
                                                        <Button
                                                            type="text"
                                                            icon={<DeleteOutlined />}
                                                            danger
                                                            onClick={() => {
                                                                confirmDelete({
                                                                    title: t('common.confirm_delete', 'Delete Confirmation'),
                                                                    content: t('cmp.editor.delete_attribute_confirm', { name: attr.key, defaultValue: `Are you sure you want to delete the attribute "${attr.key}"?` }),
                                                                    onConfirm: () => {
                                                                        const newSpecs = [...data.specifications];
                                                                        newSpecs[index].attributes = newSpecs[index].attributes.filter((_: any, i: number) => i !== originalIndex);
                                                                        updateSpecs(newSpecs);
                                                                    }
                                                                });
                                                            }}
                                                        />
                                                    </SortableAttribute>
                                                ))}
                                            </SortableContext>

                                            <Button
                                                type="dashed"
                                                block
                                                icon={<PlusOutlined />}
                                                style={{ marginTop: 12, borderRadius: 6 }}
                                                onClick={() => {
                                                    const newSpecs = [...data.specifications];
                                                    if (!newSpecs[index].attributes) newSpecs[index].attributes = [];
                                                    newSpecs[index].attributes.push({
                                                        _id: crypto.randomUUID(),
                                                        key: "",
                                                        value: ""
                                                    });
                                                    updateSpecs(newSpecs);
                                                }}
                                            >
                                                Add Attribute
                                            </Button>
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
        </div>
    );
};

export default VisualSpecEditor;
