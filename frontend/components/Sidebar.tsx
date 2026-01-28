'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Clock, Star, Plus, Edit2, Trash2, Folder, Download, Settings } from 'lucide-react';
import { Category } from '@/types';
import { DndContext, DragEndEvent, useSensor, useSensors, PointerSensor, closestCenter } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { SortableSidebarItem } from './SortableSidebarItem';

interface SidebarProps {
    currentView: string;
    categories: Category[];
    onSelectView: (view: string, catId?: number) => void;
    onDeleteCategory: (id: number) => void;
    onAddCategory: () => void;
    onEditCategory: (category: Category) => void;
    isDarkMode: boolean;
    onOpenSettings: () => void;
    onClearData: () => void;

    selectedCatId?: number;
    hideInbox?: boolean; // New
    onReorderCategories?: (ids: number[]) => void;
}

const Sidebar: React.FC<SidebarProps> = ({
    currentView,
    categories,
    onSelectView,
    onDeleteCategory,
    onAddCategory,
    onEditCategory,
    isDarkMode,
    onOpenSettings,
    onClearData,
    selectedCatId,
    hideInbox = false, // Default false
    onReorderCategories
}) => {
    // 1. Width & Resize State
    const [width, setWidth] = useState(260);
    const [isResizing, setIsResizing] = useState(false);
    const sidebarRef = useRef<HTMLDivElement>(null);

    // 2. Drag Logic
    const startResizing = useCallback(() => setIsResizing(true), []);
    const stopResizing = useCallback(() => setIsResizing(false), []);

    const resize = useCallback((mouseMoveEvent: MouseEvent) => {
        if (isResizing) {
            const newWidth = mouseMoveEvent.clientX;
            if (newWidth >= 200 && newWidth <= 600) {
                setWidth(newWidth);
            }
        }
    }, [isResizing]);

    useEffect(() => {
        if (isResizing) {
            window.addEventListener("mousemove", resize);
            window.addEventListener("mouseup", stopResizing);
        }
        return () => {
            window.removeEventListener("mousemove", resize);
            window.removeEventListener("mouseup", stopResizing);
        };
    }, [isResizing, resize, stopResizing]);

    const handleDeleteClick = (e: React.MouseEvent, id: number) => {
        e.stopPropagation();
        if (window.confirm("WARNING: This will delete the category AND ALL BOOKMARKS inside it.\n\nAre you sure you want to proceed?")) {
            onDeleteCategory(id);
        }
    };

    // Helper for Button Styles
    const getButtonStyle = (isActive: boolean) => {
        if (isActive) {
            return 'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/20 dark:text-indigo-400';
        }
        return isDarkMode
            ? 'text-gray-400 hover:bg-gray-800 hover:text-gray-200'
            : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900';
    };

    return (
        <aside
            ref={sidebarRef}
            className={`flex flex-col h-screen flex-shrink-0 relative group/sidebar ${isResizing ? 'select-none' : 'transition-[width] duration-300'
                } ${isDarkMode
                    ? 'bg-gray-900 border-gray-800'
                    : 'bg-white border-gray-200'
                } border-r`}
            style={{ width: width }}
        >
            {/* A. Logo Area */}
            <div className="p-6 pb-4">
                <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                        <Star className="h-5 w-5 fill-current" />
                    </div>
                    <span className={`text-lg font-bold truncate ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                        SmartMarks
                    </span>
                </div>
            </div>

            {/* B. Main Navigation (Scrollable) */}
            <nav className="flex-1 overflow-y-auto px-4 pb-4 space-y-6 custom-scrollbar">

                {/* Smart Views */}
                <div>
                    <h3 className={`text-xs font-semibold uppercase tracking-wider px-2 mb-2 ${isDarkMode ? 'text-gray-500' : 'text-gray-400'}`}>智能视图</h3>
                    <div className="space-y-1">
                        <button
                            onClick={() => onSelectView('top')}
                            className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-sm font-medium transition-colors ${getButtonStyle(currentView === 'top')
                                }`}
                        >
                            <Star className="h-4 w-4 shrink-0" />
                            <span className="truncate">最常访问</span>
                        </button>
                        <button
                            onClick={() => onSelectView('latest')}
                            className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-sm font-medium transition-colors ${getButtonStyle(currentView === 'latest')
                                }`}
                        >
                            <Clock className="h-4 w-4 shrink-0" />
                            <span className="truncate">最近访问</span>
                        </button>
                    </div>
                </div>

                {/* Categories */}
                <div>
                    <div className="flex items-center justify-between px-2 mb-2">
                        <h3 className={`text-xs font-semibold uppercase tracking-wider ${isDarkMode ? 'text-gray-500' : 'text-gray-400'}`}>我的分类</h3>
                        <button onClick={onAddCategory} className="text-gray-400 hover:text-indigo-600 transition-colors">
                            <Plus className="h-4 w-4" />
                        </button>
                    </div>

                    <div className="space-y-1">
                        {/* 1. Inbox / System Categories (Pinned) */}
                        {categories
                            .filter(c => (c.name === 'Inbox' || c.name === '待整理') && !hideInbox)
                            .map(cat => {
                                const isSelected = selectedCatId !== undefined && (Number(selectedCatId) === Number(cat.id));
                                return (
                                    <div key={cat.id}
                                        onClick={() => onSelectView('category', cat.id)}
                                        className={`group flex items-center justify-between rounded-lg px-2 py-2 text-sm font-medium transition-colors cursor-pointer ${getButtonStyle(isSelected)}`}
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <Folder className={`h-4 w-4 shrink-0 ${isSelected ? 'fill-current opacity-100' : 'opacity-70'}`} />
                                            <span className="truncate">📥 待整理</span>
                                        </div>
                                    </div>
                                );
                            })}

                        {/* 2. User Categories (Sortable) */}
                        <DndContext
                            sensors={useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))}
                            collisionDetection={closestCenter}
                            onDragEnd={(event: DragEndEvent) => {
                                const { active, over } = event;
                                if (active.id !== over?.id && onReorderCategories) {
                                    // Calculate new order
                                    const userCats = categories.filter(c => c.name !== 'Inbox' && c.name !== '待整理');
                                    const oldIndex = userCats.findIndex(c => c.id === active.id);
                                    const newIndex = userCats.findIndex(c => c.id === over?.id);

                                    if (oldIndex !== -1 && newIndex !== -1) {
                                        // Create new sorted list of IDs
                                        const newOrder = [...userCats];
                                        const [moved] = newOrder.splice(oldIndex, 1);
                                        newOrder.splice(newIndex, 0, moved);
                                        onReorderCategories(newOrder.map(c => c.id));
                                    }
                                }
                            }}
                        >
                            <SortableContext
                                items={categories.filter(c => c.name !== 'Inbox' && c.name !== '待整理').map(c => c.id)}
                                strategy={verticalListSortingStrategy}
                            >
                                {categories
                                    .filter(c => c.name !== 'Inbox' && c.name !== '待整理')
                                    // Assume categories are already sorted by backend/parent
                                    .map(cat => {
                                        const isSelected = selectedCatId !== undefined && (Number(selectedCatId) === Number(cat.id));
                                        return (
                                            <SortableSidebarItem key={cat.id} id={cat.id} disabled={false}>
                                                <div
                                                    onClick={() => onSelectView('category', cat.id)}
                                                    className={`group flex items-center justify-between rounded-lg px-2 py-2 text-sm font-medium transition-colors cursor-pointer ${getButtonStyle(isSelected)}`}
                                                >
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <Folder className={`h-4 w-4 shrink-0 ${isSelected ? 'fill-current opacity-100' : 'opacity-70'}`} />
                                                        <span className="truncate">{cat.name}</span>
                                                    </div>
                                                    <div className="hidden items-center gap-1 group-hover:flex shrink-0">
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); onEditCategory(cat); }}
                                                            className="p-1 text-gray-400 hover:text-indigo-500"
                                                        >
                                                            <Edit2 className="h-3 w-3" />
                                                        </button>
                                                        <button
                                                            onClick={(e) => handleDeleteClick(e, cat.id)}
                                                            className="p-1 text-gray-400 hover:text-red-500"
                                                        >
                                                            <Trash2 className="h-3 w-3" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </SortableSidebarItem>
                                        );
                                    })}
                            </SortableContext>
                        </DndContext>
                    </div>
                </div>
            </nav>

            {/* C. Footer Actions */}
            <div className={`p-4 border-t mt-auto ${isDarkMode ? 'border-gray-800 bg-gray-900/50' : 'border-gray-200 bg-gray-50'}`}>

                {/* Settings Button (New) */}
                <button
                    onClick={onOpenSettings}
                    className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 mb-3 text-sm font-medium transition-colors ${isDarkMode
                        ? 'text-gray-400 hover:bg-gray-800 hover:text-white'
                        : 'text-gray-600 hover:bg-gray-200 hover:text-gray-900'
                        }`}
                >
                    <Settings className="h-4 w-4" />
                    <span>个性化设置</span>
                </button>

                <div className="flex items-center gap-2">
                    <button
                        onClick={() => window.open('/api/export', '_blank')}
                        className={`flex flex-1 items-center justify-center gap-2 rounded-lg border py-2 text-sm font-medium transition-colors ${isDarkMode
                            ? 'border-zinc-700 bg-zinc-800 text-gray-300 hover:bg-zinc-700'
                            : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-100'
                            }`}
                        title="导出数据"
                    >
                        <Download className="h-4 w-4" />
                        <span>导出</span>
                    </button>

                    <button
                        onClick={onClearData}
                        className={`flex flex-1 items-center justify-center gap-2 rounded-lg border py-2 text-sm font-medium transition-colors ${isDarkMode
                            ? 'border-zinc-700 bg-zinc-800 text-red-400 hover:bg-red-900/20'
                            : 'border-gray-200 bg-white text-red-600 hover:bg-red-50'
                            }`}
                        title="清空数据"
                    >
                        <Trash2 className="h-4 w-4" />
                        <span>清空</span>
                    </button>
                </div>
            </div>

            {/* D. Resize Handle */}
            <div
                onMouseDown={startResizing}
                className={`absolute right-0 top-0 w-1 h-full cursor-col-resize hover:bg-blue-500/30 transition-colors z-50 ${isResizing ? 'bg-blue-600 w-1' : 'bg-transparent'}`}
            />
        </aside>
    );
};

export default Sidebar;
