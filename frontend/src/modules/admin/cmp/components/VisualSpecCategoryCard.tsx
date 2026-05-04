import React from 'react';
import { ChevronDown, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useTranslation } from 'react-i18next';
import Card from '../../../../components/ui/Card';
import { SortableCategory, SortableAttribute } from './VisualSpecSortables';

import type { DeviceRawData, SpecAttribute } from '../../../../types/device';
import type { ConfirmPopupProps } from '../../../../components/common/ConfirmPopup';

interface VisualSpecCategoryCardProps {
    spec: NonNullable<DeviceRawData['specifications']>[number];
    index: number;
    isCollapsed: boolean;
    activeId: string | null;
    visibleAttributes: Array<{ attr: SpecAttribute, originalIndex: number }>;
    data: DeviceRawData;
    onToggleCollapse: (id: string) => void;
    onUpdateSpecs: (newSpecs: Required<DeviceRawData>['specifications']) => void;
    onConfirmDelete: (options: Omit<ConfirmPopupProps, 'icon' | 'okType' | 'okText' | 'cancelText'>) => void;
    onGenerateUUID: () => string;
}

export const VisualSpecCategoryCard: React.FC<VisualSpecCategoryCardProps> = ({
    spec,
    index,
    isCollapsed,
    activeId,
    visibleAttributes,
    data,
    onToggleCollapse,
    onUpdateSpecs,
    onConfirmDelete,
    onGenerateUUID
}) => {
    const { t } = useTranslation();

    return (
        <SortableCategory key={spec._id} id={spec._id || ''} isDragging={activeId === spec._id}>
            <Card
                title={
                    <div className="visual-spec-category-header">
                        <button
                            type="button"
                            className="ui-button ui-button-ghost"
                            onClick={() => onToggleCollapse(spec._id || '')}
                        >
                            {isCollapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
                        </button>
                        <input
                            value={spec.category}
                            onChange={(e) => {
                                if (!data.specifications) return;
                                const newSpecs = [...data.specifications];
                                newSpecs[index].category = e.target.value;
                                onUpdateSpecs(newSpecs);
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
                            onConfirmDelete({
                                title: t('common.confirm_delete_title'),
                                content: t('cmp.editor.delete_category_confirm', {
                                    name: spec.category,
                                }),
                                onConfirm: () => {
                                    const newSpecs = (data.specifications || []).filter((_, i: number) => i !== index);
                                    onUpdateSpecs(newSpecs);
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
                                .map(({ attr }) => attr._id)
                                .filter((id): id is string => Boolean(id))}
                            strategy={verticalListSortingStrategy}
                        >
                            <div className="visual-spec-attr-list">
                                {visibleAttributes.map(({ attr, originalIndex }) => (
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
                                                    const newSpecs = [...(data.specifications || [])];
                                                    if (newSpecs[index]?.attributes) {
                                                        newSpecs[index].attributes[originalIndex].key = e.target.value;
                                                        onUpdateSpecs(newSpecs);
                                                    }
                                                }}
                                                className="visual-spec-input"
                                            />
                                            <div className="visual-spec-separator" />
                                            <textarea
                                                placeholder="Value"
                                                value={attr.value}
                                                onChange={(e) => {
                                                    const newSpecs = [...(data.specifications || [])];
                                                    if (newSpecs[index]?.attributes) {
                                                        newSpecs[index].attributes[originalIndex].value = e.target.value;
                                                        onUpdateSpecs(newSpecs);
                                                    }
                                                }}
                                                className="visual-spec-textarea"
                                                rows={1}
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            className="ui-button ui-button-ghost ui-button-danger"
                                            onClick={() => {
                                                onConfirmDelete({
                                                    title: t('common.confirm_delete_title'),
                                                    content: t('cmp.editor.delete_attribute_confirm', {
                                                        name: attr.key,
                                                    }),
                                                    onConfirm: () => {
                                                        const specs = data.specifications || [];
                                                        if (specs[index]?.attributes) {
                                                            specs[index].attributes = specs[index].attributes!.filter(
                                                                (_, i: number) => i !== originalIndex,
                                                            );
                                                            onUpdateSpecs([...specs]);
                                                        }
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
                                const newSpecs = [...(data.specifications || [])];
                                if (!newSpecs[index].attributes) newSpecs[index].attributes = [];
                                newSpecs[index].attributes!.push({
                                    _id: onGenerateUUID(),
                                    key: '',
                                    value: '',
                                });
                                onUpdateSpecs(newSpecs);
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
};
