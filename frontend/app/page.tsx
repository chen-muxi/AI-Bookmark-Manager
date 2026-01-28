"use client";

import React, { useEffect, useState, useRef } from 'react';
import { Plus, Activity, Search, Wand2, Sparkles } from 'lucide-react';
import BookmarkCard from '@/components/BookmarkCard';
import AddBookmarkModal from '@/components/AddBookmarkModal';
import Link from 'next/link';
import { Toast, ToastType } from '@/components/Toast';
import Sidebar from '@/components/Sidebar';
import CategoryModal from '@/components/CategoryModal';
import EditBookmarkModal from '@/components/EditBookmarkModal';
import ConfirmModal from '@/components/ConfirmModal';
import SettingsModal from '@/components/SettingsModal';
import AIModal from '@/components/AIModal';
import EditCategoryModal from '@/components/EditCategoryModal';
import AddCategoryModal from '@/components/AddCategoryModal'; // New Import
import { Bookmark, Category } from '@/types';

import { isSunUp } from '@/utils/sunCalc';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, rectSortingStrategy } from '@dnd-kit/sortable';
import { SortableBookmark } from '@/components/SortableBookmark';

// 1. Engine Configuration
const SEARCH_ENGINES = [
    // --- 国际主流 ---
    {
        id: 'google',
        name: 'Google',
        url: 'https://www.google.com/search?q=',
        logo: <img src="https://www.google.com/favicon.ico" alt="Google" className="w-4 h-4 object-contain" />
    },
    {
        id: 'bing',
        name: 'Bing',
        url: 'https://www.bing.com/search?q=',
        logo: <img src="https://www.bing.com/favicon.ico" alt="Bing" className="w-4 h-4 object-contain" />
    },

    // --- 国内主流 ---
    {
        id: 'baidu',
        name: 'Baidu',
        url: 'https://www.baidu.com/s?wd=',
        logo: <img src="https://www.baidu.com/favicon.ico" alt="Baidu" className="w-4 h-4 object-contain" />
    },
    {
        id: 'sogou',
        name: 'Sogou',
        url: 'https://www.sogou.com/web?query=',
        logo: <img src="https://www.sogou.com/favicon.ico" alt="Sogou" className="w-4 h-4 object-contain" />
    },
    {
        id: 'so',
        name: '360',
        url: 'https://www.so.com/s?q=',
        logo: <img src="https://www.so.com/favicon.ico" alt="360" className="w-4 h-4 object-contain" />
    },

    // --- 特色/隐私 ---
    {
        id: 'duckduckgo',
        name: 'DuckDuckGo',
        url: 'https://duckduckgo.com/?q=',
        logo: <img src="https://duckduckgo.com/favicon.ico" alt="DuckDuckGo" className="w-4 h-4 object-contain" />
    },
    {
        id: 'yandex',
        name: 'Yandex',
        url: 'https://yandex.com/search/?text=',
        logo: <img src="https://yandex.com/favicon.ico" alt="Yandex" className="w-4 h-4 object-contain" />
    },

    // --- AI 与 开发 ---
    {
        id: 'perplexity',
        name: 'Perplexity',
        url: 'https://www.perplexity.ai/search?q=',
        logo: <img src="https://www.google.com/s2/favicons?domain=www.perplexity.ai&sz=64" alt="Perplexity" className="w-4 h-4 object-contain" />
    },
    {
        id: 'github',
        name: 'GitHub',
        url: 'https://github.com/search?q=',
        logo: <img src="https://github.com/favicon.ico" alt="GitHub" className="w-4 h-4 object-contain filter dark:invert" />
    },
];

export default function Home() {
    // --- 1. Central Data State ---
    const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
    const [filteredBookmarks, setFilteredBookmarks] = useState<Bookmark[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    // --- 2. View & Search State ---
    const [currentView, setCurrentView] = useState('latest');
    const [selectedCatId, setSelectedCatId] = useState<number | undefined>(undefined);
    const [searchQuery, setSearchQuery] = useState('');

    // Search Engine State
    const [currentEngine, setCurrentEngine] = useState('google');
    const [showEngineMenu, setShowEngineMenu] = useState(false);
    const searchMenuRef = useRef<HTMLDivElement>(null);

    // --- 3. Modal State ---
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);

    // Legacy Category Modal (Keep for ADD logic if needed, or replace if fully redundant)
    // Assuming we use this for ADDING categories still
    const [isCatModalOpen, setIsCatModalOpen] = useState(false);
    const [catModalMode, setCatModalMode] = useState<'add' | 'edit'>('add');
    const [selectedCat, setSelectedCat] = useState<Category | undefined>(undefined);

    // New Editing Modal State
    const [isEditCategoryOpen, setIsEditCategoryOpen] = useState(false);
    const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false); // New
    const [clearDataModalOpen, setClearDataModalOpen] = useState(false); // New
    const [editingCategory, setEditingCategory] = useState<{ id: number; name: string; description?: string } | undefined>(undefined);

    const [editingBookmark, setEditingBookmark] = useState<Bookmark | null>(null);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [deleteId, setDeleteId] = useState<number | null>(null);

    // AI Modal State
    const [aiModalOpen, setAiModalOpen] = useState(false);
    const [aiModalType, setAiModalType] = useState<'sort' | 'check' | 'describe'>('sort');
    const [aiLoading, setAiLoading] = useState(false);
    const [aiSuccessMessage, setAiSuccessMessage] = useState('');

    // Toast State
    const [toast, setToast] = useState<{ show: boolean, message: string, type: ToastType }>({ show: false, message: '', type: 'success' });

    // AI Task Polling State
    const [activeAiTask, setActiveAiTask] = useState<string | null>(null);

    // Import Success State (New)
    const [importCount, setImportCount] = useState<number | null>(null);

    // Config Dnd Sensors
    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    // --- 4. Personalization State (Hydration Fix) ---
    const [isDarkMode, setIsDarkMode] = useState(true);
    const [isAutoTheme, setIsAutoTheme] = useState(false);
    const [bgImage, setBgImage] = useState<string | null>(null);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [mounted, setMounted] = useState(false);
    const abortControllerRef = useRef<AbortController | null>(null);
    const [hideInbox, setHideInbox] = useState(false);

    // Search Debounce
    const [debouncedQuery, setDebouncedQuery] = useState('');
    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedQuery(searchQuery);
        }, 300);
        return () => clearTimeout(handler);
    }, [searchQuery]);

    // --- Category Reordering ---
    const handleReorderCategories = async (newOrderIds: number[]) => {
        setCategories(prev => {
            const map = new Map(prev.map(c => [c.id, c]));
            const systemCats = prev.filter(c => c.name === 'Inbox' || c.name === '待整理');
            const reorderedUserCats = newOrderIds.map(id => map.get(id)).filter((c): c is Category => !!c);
            const seen = new Set(systemCats.map(c => c.id));
            const uniqueReordered = reorderedUserCats.filter(c => !seen.has(c.id));
            return [...systemCats, ...uniqueReordered];
        });
        try {
            await fetch('/api/categories/reorder', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newOrderIds)
            });
        } catch (error) {
            console.error("Reorder failed", error);
            const res = await fetch('/api/categories');
            if (res.ok) setCategories(await res.json());
        }
    };

    // --- Initialization Effect (Client Only) ---
    useEffect(() => {
        setMounted(true);

        // 1. Load Background
        const savedBg = localStorage.getItem('bg_image_pref');
        if (savedBg) setBgImage(savedBg);

        // 2. Load Auto Theme
        const savedAuto = localStorage.getItem('auto_theme_pref');
        const isAuto = savedAuto === 'true';
        setIsAutoTheme(isAuto);

        // 3. Load Theme (if Manual)
        if (!isAuto) {
            const savedTheme = localStorage.getItem('theme_pref');
            if (savedTheme) setIsDarkMode(savedTheme === 'dark');
        } else {
            checkAutoTheme();
        }

        // 3.5 Load Interface Settings
        const savedHideInbox = localStorage.getItem('hide_inbox_pref');
        if (savedHideInbox) setHideInbox(savedHideInbox === 'true');

        // 4. Load Search Engine
        const savedEngine = localStorage.getItem('search_engine_pref');
        if (savedEngine && SEARCH_ENGINES.find(e => e.id === savedEngine)) {
            setCurrentEngine(savedEngine);
        }

        // 5. Load View State
        const savedView = localStorage.getItem('sb_currentView');
        const savedCatId = localStorage.getItem('sb_selectedCatId');
        if (savedView) {
            if (savedView === 'category' && !savedCatId) {
                setCurrentView('latest');
            } else {
                setCurrentView(savedView);
            }
        }
        if (savedCatId) setSelectedCatId(Number(savedCatId));

        // 5. Initial Data
        // refreshData(); -> Removed to avoid race condition. useEffect below handles it.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // --- Persistence Effects (Only after Mount) ---

    // Auto Theme Logic
    useEffect(() => {
        if (!mounted) return;
        localStorage.setItem('auto_theme_pref', String(isAutoTheme));
        if (isAutoTheme) {
            checkAutoTheme();
            const interval = setInterval(checkAutoTheme, 10 * 60 * 1000);
            return () => clearInterval(interval);
        }
    }, [isAutoTheme, mounted]);

    // Manual Theme Logic
    useEffect(() => {
        if (!mounted) return;
        if (!isAutoTheme) {
            localStorage.setItem('theme_pref', isDarkMode ? 'dark' : 'light');
        }
    }, [isDarkMode, isAutoTheme, mounted]);

    // Background Image Logic
    useEffect(() => {
        if (!mounted) return;
        if (bgImage) {
            try {
                localStorage.setItem('bg_image_pref', bgImage);
            } catch (e) {
                console.error("Failed to save bg image", e);
            }
        } else {
            localStorage.removeItem('bg_image_pref');
        }
    }, [bgImage, mounted]);

    // Persist View State
    useEffect(() => {
        if (!mounted) return;
        localStorage.setItem('sb_currentView', currentView);
        if (selectedCatId !== undefined) {
            localStorage.setItem('sb_selectedCatId', String(selectedCatId));
        } else {
            localStorage.removeItem('sb_selectedCatId');
        }
    }, [currentView, selectedCatId, mounted]);

    // Click Outside Logic
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (searchMenuRef.current && !searchMenuRef.current.contains(event.target as Node)) {
                setShowEngineMenu(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    // Persist Hide Inbox
    useEffect(() => {
        if (!mounted) return;
        localStorage.setItem('hide_inbox_pref', String(hideInbox));
    }, [hideInbox, mounted]);


    // --- Core Logic: Check Auto Theme ---
    const checkAutoTheme = () => {
        if (!navigator.geolocation) {
            console.warn("Geolocation not supported");
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const isDay = isSunUp(pos.coords.latitude, pos.coords.longitude);
                console.log(`[AutoTheme] Is Day: ${isDay} (Lat: ${pos.coords.latitude.toFixed(2)})`);
                setIsDarkMode(!isDay);
            },
            (err) => {
                console.error("Loc Error", err);
                const h = new Date().getHours();
                setIsDarkMode(!(h >= 6 && h < 18));
            }
        );
    };


    // --- Search Logic (Multi-Engine) ---
    const handleSearchKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && searchQuery.trim()) {
            const engine = SEARCH_ENGINES.find(e => e.id === currentEngine) || SEARCH_ENGINES[0];
            window.open(`${engine.url}${encodeURIComponent(searchQuery)}`, '_blank');
        }
    };

    useEffect(() => {
        // Client-side filtering removed in favor of backend search
        // We just sync bookmarks to filteredBookmarks for now to maintain compatibility with render
        setFilteredBookmarks(bookmarks);
    }, [bookmarks]);


    // --- Data Logic ---
    const refreshData = async (showLoading = true) => {
        // Cancel previous request
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }
        const controller = new AbortController();
        abortControllerRef.current = controller;

        if (showLoading) setIsLoading(true);
        try {
            const catRes = await fetch('/api/categories', { signal: controller.signal });
            if (catRes.ok) {
                const newCats = await catRes.json();
                setCategories(newCats);

                // Auto Unhide Inbox if meaningful content exists
                const inbox = newCats.find((c: any) => c.name === 'Inbox' || c.name === '待整理');
                if (inbox && inbox.bookmark_count > 0 && hideInbox) {
                    setHideInbox(false);
                    // notify? No, just do it.
                }
            }

            let url = `/api/bookmarks?filter_type=${currentView}`;

            // Global Search Override
            if (debouncedQuery.trim()) {
                url = `/api/bookmarks?q=${encodeURIComponent(debouncedQuery.trim())}`;
            } else if (currentView === 'category' && selectedCatId) {
                url += `&category_id=${selectedCatId}`;
            }
            const bkRes = await fetch(url, { signal: controller.signal });
            if (bkRes.ok) setBookmarks(await bkRes.json());
        } catch (e: any) {
            if (e.name !== 'AbortError') {
                console.error(e);
            }
        } finally {
            // Only turn off loading if this is still the active request? 
            // Actually, if aborted, we stop. If finished, we stop.
            if (abortControllerRef.current === controller && showLoading) {
                setIsLoading(false);
            }
        }
    };

    useEffect(() => {
        refreshData();
    }, [currentView, selectedCatId, debouncedQuery]);

    // --- AI Status Polling ---
    useEffect(() => {
        if (!activeAiTask) return;

        const interval = setInterval(async () => {
            try {
                const res = await fetch('/api/system/status');
                if (res.ok) {
                    const statusData = await res.json();
                    const currentState = statusData[activeAiTask]; // 'running', 'completed', 'failed', 'idle'

                    if (currentState === 'completed') {
                        setToast({ show: true, message: 'AI 任务已完成！页面已自动刷新。', type: 'success' });
                        setActiveAiTask(null);
                        setAiLoading(false);
                        setAiModalOpen(false);
                        refreshData();
                    } else if (currentState === 'failed') {
                        setToast({ show: true, message: 'AI 任务执行失败，请稍后重试。', type: 'error' });
                        setActiveAiTask(null);
                        setAiLoading(false);
                    }
                    // If 'running', continue polling
                }
            } catch (e) {
                console.error("Polling error", e);
            }
        }, 2000);

        return () => clearInterval(interval);
    }, [activeAiTask]);


    const handleViewChange = (view: string, catId?: number) => {
        setCurrentView(view);
        setSelectedCatId(catId);
        setSearchQuery('');
    };

    const handleDeleteCategory = async (id: number) => {
        try {
            await fetch(`/api/categories/${id}`, { method: 'DELETE' });
            if (currentView === 'category' && selectedCatId === id) {
                handleViewChange('latest');
            } else {
                refreshData();
            }
        } catch (e) {
            alert("Error");
        }
    };

    const handleDeleteBookmark = async (id: number) => {
        setDeleteId(id);
    };

    const executeDelete = async () => {
        if (!deleteId) return;

        // Optimistic UI: Remove immediately from view
        const prevBookmarks = bookmarks;
        setBookmarks(prev => prev.filter(b => b.id !== deleteId));
        setDeleteId(null); // Close modal immediately

        try {
            await fetch(`/api/bookmarks/${deleteId}`, { method: 'DELETE' });
            // Silent refresh to sync categories/counts
            refreshData(false);
        } catch (e) {
            alert("Delete failed.");
            setBookmarks(prevBookmarks); // Revert on failure
        }
    };

    // --- AI Modal Logic ---

    const handleAiSort = () => {
        setAiModalType('sort');
        setAiSuccessMessage('');
        setAiModalOpen(true);
    };

    const handleAiCheck = () => {
        setAiModalType('check');
        setAiSuccessMessage('');
        setAiModalOpen(true);
    };

    const handleAiDescribe = () => {
        setAiModalType('describe');
        setAiSuccessMessage('');
        setAiModalOpen(true);
    };

    const executeAiAction = async (options?: any) => {
        setAiLoading(true); // UI Loading state
        try {
            if (aiModalType === 'sort') {
                const payload = {
                    strict_mode: options?.strict || false,
                    scope: options?.scope || 'inbox'
                };

                const res = await fetch('/api/bookmarks/autosort', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                if (res.ok) {
                    // Start Polling
                    setActiveAiTask('sort');
                    // setAiSuccessMessage('AI 智能整理任务已启动！请稍后刷新页面查看结果。'); # Replaced by Toast
                    // Don't close immediately, let user see it started? Or close and show toast later.
                    // Let's keep modal open? No, close modal and show "Task Started" toast perhaps?
                    // Original plan: notifications prompt user to refresh. Now doing auto-refresh.
                    setAiSuccessMessage('任务已启动... (请等待后台处理)');
                } else {
                    alert("启动失败");
                    setAiLoading(false);
                }
            } else if (aiModalType === 'describe') {
                const payload = {
                    optimize_categories: options?.optimize_categories ?? true,
                    optimize_bookmarks: options?.optimize_bookmarks ?? true,
                    shorten_titles: options?.shorten_titles ?? false
                };
                const res = await fetch('/api/bookmarks/optimize', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (res.ok) {
                    setActiveAiTask('optimize');
                    setAiSuccessMessage('任务已启动... (请等待后台处理)');
                } else {
                    alert("启动失败");
                    setAiLoading(false);
                }
            } else {
                const res = await fetch('/api/bookmarks/check-health', { method: 'POST' });
                if (res.ok) {
                    setActiveAiTask('check');
                    setAiSuccessMessage('任务已启动... (请等待后台处理)');
                } else {
                    alert("启动失败");
                    setAiLoading(false);
                }
            }
        } catch (error) {
            console.error(error);
            alert("执行出错");
            setAiLoading(false);
        }
        // finally setAiLoading(false) moved to polling completion
    };

    // --- Category Edit Modal Logic ---
    const openEditCategory = (cat: Category) => {
        setEditingCategory(cat);
        setIsEditCategoryOpen(true);
    };

    const handleSaveCategory = async (id: number, name: string, description: string) => {
        try {
            const res = await fetch(`/api/categories/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, description })
            });
            if (res.ok) {
                refreshData();
                setIsEditCategoryOpen(false);
            } else {
                alert("更新失败");
            }
        } catch (e) {
            console.error(e);
            alert("Error");
        }
    };

    // --- Add Category Logic ---
    const handleAddCategory = async (name: string, description: string) => {
        try {
            const res = await fetch('/api/categories', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, description })
            });
            if (res.ok) {
                refreshData();
                setIsAddCategoryOpen(false);
            } else {
                alert("创建失败");
            }
        } catch (e) {
            console.error(e);
            alert("Error");
        }
    };

    // --- Clear Data Logic ---
    const handleClearDataConfirm = async () => {
        try {
            await fetch('/api/system/reset', { method: 'DELETE' });
            window.location.reload();
        } catch (e) {
            alert("Failed to reset system");
        }
    };


    const getHeaderTitle = () => {
        if (debouncedQuery.trim()) return `搜索结果: "${debouncedQuery}"`;
        if (currentView === 'latest') return '最近访问';
        if (currentView === 'top') return '最常访问';
        if (currentView === 'category') {
            const cat = categories.find(c => c.id === selectedCatId);
            if (!cat) return '书签列表';
            return (cat.name === 'Inbox' || cat.name === '待整理') ? '待整理' : cat.name;
        }
        return 'AI Bookmark Manager';
    };

    const getHeaderDescription = () => {
        if (debouncedQuery.trim()) return `找到 ${filteredBookmarks.length} 个相关书签`;
        if (currentView === 'latest') return '按访问时间排序';
        if (currentView === 'top') return '访问频率最高';
        const cat = categories.find(c => c.id === selectedCatId);
        if (cat) return cat.description || '';
        return 'AI驱动的智能书签管理';
    };

    return (
        <div className={`flex h-screen overflow-hidden transition-colors duration-500 ${isDarkMode ? 'dark bg-gray-900 text-gray-100' : 'bg-gray-50 text-gray-900'}`}>

            {bgImage && (
                <div
                    className="absolute inset-0 z-0 transition-opacity duration-500"
                    style={{
                        backgroundImage: `url(${bgImage})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        filter: isDarkMode ? 'brightness(0.4)' : 'brightness(0.95)'
                    }}
                />
            )}

            {/* Global Toast */}
            {toast.show && (
                <Toast
                    message={toast.message}
                    type={toast.type}
                    onClose={() => setToast({ ...toast, show: false })}
                />
            )}

            <Sidebar
                currentView={currentView === 'category' ? '' : currentView}
                categories={categories}
                onSelectView={handleViewChange}
                // onAddCategory={() => { setCatModalMode('add'); setSelectedCat(undefined); setIsCatModalOpen(true); }} // Old
                onAddCategory={() => setIsAddCategoryOpen(true)} // New
                onEditCategory={openEditCategory}
                onDeleteCategory={handleDeleteCategory}
                isDarkMode={isDarkMode}
                onOpenSettings={() => setIsSettingsOpen(true)}
                onClearData={() => setClearDataModalOpen(true)} // New
                selectedCatId={debouncedQuery.trim() ? undefined : selectedCatId}
                hideInbox={hideInbox}
                onReorderCategories={handleReorderCategories}
                className="relative z-10"
            />

            <main className="flex-1 flex flex-col h-full overflow-hidden relative z-10">
                <div className="flex-1 overflow-y-auto p-8 scroll-smooth custom-scrollbar">

                    <div className="mb-8 flex items-center justify-between gap-4">
                        <div className="hidden md:block shrink-0 min-w-[200px]">
                            <h1 className={`text-2xl font-bold tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                                {getHeaderTitle()}
                            </h1>
                            <p className={`text-sm mt-1 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                                {getHeaderDescription()}
                            </p>
                        </div>

                        {/* Search Bar Container */}
                        <div className="flex-1 max-w-xl relative group">

                            {/* 1. Engine Selector (Icon Version) */}
                            <div
                                ref={searchMenuRef}
                                className="absolute inset-y-0 left-0 pl-1 flex items-center z-10"
                            >
                                <button
                                    onClick={() => setShowEngineMenu(!showEngineMenu)}
                                    className={`h-full flex items-center gap-1 px-2.5 rounded-l-xl border-r transition-colors cursor-pointer select-none
                                        ${isDarkMode
                                            ? 'border-gray-700 hover:bg-gray-700 text-gray-300'
                                            : 'border-gray-200 hover:bg-gray-100 text-gray-600'
                                        }`}
                                >
                                    <span className="flex items-center justify-center w-5 h-5">
                                        {SEARCH_ENGINES.find(e => e.id === currentEngine)?.logo}
                                    </span>
                                    <span className="opacity-50 text-[10px] scale-75">▼</span>
                                </button>

                                {showEngineMenu && (
                                    <div className={`absolute top-full left-0 mt-2 w-40 rounded-xl shadow-xl border overflow-hidden py-1 z-50
                                        ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
                                        {SEARCH_ENGINES.map((engine) => (
                                            <button
                                                key={engine.id}
                                                onClick={() => {
                                                    setCurrentEngine(engine.id);
                                                    setShowEngineMenu(false);
                                                    localStorage.setItem('search_engine_pref', engine.id);
                                                }}
                                                className={`w-full text-left px-3 py-2.5 text-sm transition-colors flex items-center justify-between
                                                    ${currentEngine === engine.id
                                                        ? (isDarkMode ? 'bg-blue-600/20 text-blue-400' : 'bg-blue-50 text-blue-600')
                                                        : (isDarkMode ? 'text-gray-300 hover:bg-gray-700' : 'text-gray-700 hover:bg-gray-50')
                                                    }`}
                                            >
                                                <span className="flex items-center gap-3">
                                                    <span className="w-5 h-5 flex items-center justify-center">{engine.logo}</span>
                                                    <span>{engine.name}</span>
                                                </span>
                                                {currentEngine === engine.id && <span className="text-xs">✓</span>}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* 2. Input */}
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onKeyDown={handleSearchKeyDown}
                                placeholder={`在 ${SEARCH_ENGINES.find(e => e.id === currentEngine)?.name} 或书签中搜索...`}
                                className={`block w-full rounded-xl py-3.5 pl-20 pr-4 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all duration-200 
                                    ${isDarkMode
                                        ? 'bg-gray-800/80 border border-gray-700 text-white placeholder:text-gray-500 backdrop-blur-md'
                                        : 'bg-white/80 border border-gray-200 text-gray-900 placeholder:text-gray-400 shadow-sm backdrop-blur-md'
                                    }`}
                            />
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                            <button
                                onClick={handleAiSort}
                                className={`hidden sm:flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white shadow-lg transition-all hover:scale-105 bg-gradient-to-r from-purple-600 to-blue-600`}
                            >
                                <Sparkles className="w-4 h-4" />
                                AI 整理
                            </button>
                            <button
                                onClick={handleAiDescribe}
                                className={`hidden sm:flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white shadow-lg transition-all hover:scale-105 bg-gradient-to-r from-amber-500 to-orange-600`}
                            >
                                <Wand2 className="w-4 h-4" />
                                AI 优化
                            </button>
                            <button
                                onClick={handleAiCheck}
                                className={`hidden sm:flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white shadow-lg transition-all hover:scale-105 bg-gradient-to-r from-emerald-500 to-teal-600`}
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                                    <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                                </svg>
                                AI 体检
                            </button>
                            <button
                                onClick={() => setIsAddModalOpen(true)}
                                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-lg transition-all"
                            >
                                <Plus className="h-4 w-4" />
                                <span className="hidden sm:inline">添加书签</span>
                            </button>
                        </div>
                    </div>

                    {isLoading ? (
                        <div className="text-center py-20 text-gray-500">Loading...</div>
                    ) : (
                        <DndContext
                            sensors={sensors}
                            collisionDetection={closestCenter}
                            onDragEnd={(event: DragEndEvent) => {
                                const { active, over } = event;
                                if (over && active.id !== over.id) {
                                    setBookmarks((items) => {
                                        const oldIndex = items.findIndex((i) => i.id === active.id);
                                        const newIndex = items.findIndex((i) => i.id === over.id);
                                        const newOrder = arrayMove(items, oldIndex, newIndex);

                                        // Background Sync
                                        const ids = newOrder.map(b => b.id);
                                        fetch('/api/bookmarks/reorder', {
                                            method: 'PUT',
                                            headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify(ids)
                                        }).catch(console.error);

                                        return newOrder;
                                    });
                                }
                            }}
                        >
                            <SortableContext
                                items={filteredBookmarks.map(b => b.id)}
                                strategy={rectSortingStrategy}
                            >
                                <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-6 pb-20">

                                    {filteredBookmarks.map((bookmark) => (
                                        <SortableBookmark
                                            key={bookmark.id}
                                            id={bookmark.id}
                                            disabled={!(currentView === 'category' && selectedCatId && !debouncedQuery.trim())}
                                        >
                                            <BookmarkCard
                                                bookmark={bookmark}
                                                onDelete={handleDeleteBookmark}
                                                onEdit={(b) => {
                                                    setEditingBookmark(b);
                                                    setIsEditModalOpen(true);
                                                }}
                                                isDarkMode={isDarkMode}
                                            />
                                        </SortableBookmark>
                                    ))}
                                    {filteredBookmarks.length === 0 && (
                                        <div className="col-span-full py-20 text-center text-gray-500">
                                            {searchQuery ? `未找到匹配书签，按回车搜索 ${SEARCH_ENGINES.find(e => e.id === currentEngine)?.name}` : '暂无书签'}
                                        </div>
                                    )}
                                </div>
                            </SortableContext>
                        </DndContext>
                    )}
                </div>

                {/* Import Success Modal */}
                {importCount !== null && (
                    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in duration-200">
                        <div className="w-full max-w-sm bg-gray-900 border border-gray-800 rounded-2xl shadow-2xl p-6 text-center transform transition-all scale-100">
                            <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center mx-auto mb-4 animate-in zoom-in duration-300">
                                <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="text-green-500">
                                    <path d="M20 6L9 17l-5-5" />
                                </svg>
                            </div>
                            <h3 className="text-xl font-bold text-white mb-2">导入成功</h3>
                            <p className="text-gray-400 mb-6">
                                已成功导入 <span className="text-green-400 font-bold text-lg">{importCount}</span> 个书签
                            </p>
                            <button
                                onClick={() => setImportCount(null)}
                                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl transition-all shadow-lg shadow-blue-500/20 active:scale-95"
                            >
                                知道了
                            </button>
                        </div>
                    </div>
                )}

                <AddBookmarkModal
                    isDarkMode={isDarkMode}
                    isOpen={isAddModalOpen}
                    onClose={() => setIsAddModalOpen(false)}
                    initialCategory={(() => {
                        if (currentView === 'category' && selectedCatId) {
                            const cat = categories.find((c: any) => c.id === selectedCatId);
                            if (cat) return cat.name;
                        }
                        // Default to Inbox/Unorganized if not in a specific category
                        const inbox = categories.find((c: any) => c.name === 'Inbox' || c.name === '待整理');
                        return inbox ? inbox.name : 'Inbox';
                    })()}
                    onAdd={async (data) => {
                        const res = await fetch('/api/bookmarks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
                        if (res.ok) refreshData();
                    }}
                    onImport={async (file, mode) => {
                        const formData = new FormData();
                        formData.append('file', file);
                        formData.append('mode', mode || 'structure');
                        const res = await fetch('/api/bookmarks/import', { method: 'POST', body: formData });
                        if (res.ok) {
                            const data = await res.json();
                            setImportCount(data.count || 0);
                            setHideInbox(false);

                            // Refresh and Switch View
                            const catRes = await fetch('/api/categories');
                            if (catRes.ok) {
                                const newCats = await catRes.json();
                                setCategories(newCats);
                                const inbox = newCats.find((c: any) => c.name === 'Inbox' || c.name === '待整理');
                                if (inbox) {
                                    setCurrentView('category');
                                    setSelectedCatId(inbox.id);
                                }
                            }
                            refreshData(); // Refresh bookmarks for the new view
                            setIsAddModalOpen(false);
                        }
                    }}
                    onScreenshot={async (file) => {
                        const reader = new FileReader();
                        return new Promise((resolve) => {
                            reader.onloadend = async () => {
                                try {
                                    const res = await fetch('/api/ai/analyze', {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ screenshot: reader.result })
                                    });
                                    if (res.ok) {
                                        resolve(await res.json());
                                    } else {
                                        console.error("AI Analysis failed:", res.status, await res.text());
                                        resolve(null); // Resolve null to stop loading state
                                    }
                                } catch (e) {
                                    console.error("AI Analysis Error:", e);
                                    resolve(null);
                                }
                            };
                            reader.readAsDataURL(file);
                        });
                    }}
                />

                <CategoryModal isOpen={isCatModalOpen} mode={catModalMode} initialData={selectedCat} onClose={() => setIsCatModalOpen(false)} onSuccess={refreshData} />
                <EditBookmarkModal
                    isOpen={isEditModalOpen}
                    onClose={() => { setIsEditModalOpen(false); setEditingBookmark(null); }}
                    onSuccess={refreshData}
                    bookmark={editingBookmark}
                    isDarkMode={isDarkMode}
                />

                <EditCategoryModal
                    isOpen={isEditCategoryOpen}
                    onClose={() => setIsEditCategoryOpen(false)}
                    category={editingCategory}
                    onConfirm={handleSaveCategory}
                    isDarkMode={isDarkMode}
                />

                <AddCategoryModal
                    isOpen={isAddCategoryOpen}
                    onClose={() => setIsAddCategoryOpen(false)}
                    onConfirm={handleAddCategory}
                    isDarkMode={isDarkMode}
                />

                <AIModal
                    isOpen={aiModalOpen}
                    onClose={() => setAiModalOpen(false)}
                    onConfirm={!aiSuccessMessage ? executeAiAction : undefined} // Hide button if success
                    title={aiModalType === 'sort' ? 'AI 智能整理' : aiModalType === 'describe' ? 'AI 智能优化' : 'AI 健康体检'}
                    message={
                        aiModalType === 'sort'
                            ? "AI默认只分析【待整理】中的书签，将其移动到最合适的现有分类中；如果找不到合适的分类，将自动创建新分类。"
                            : aiModalType === 'describe'
                                ? "请选择您需要优化的内容："
                                : "系统将依次检查所有书签的链接有效性。失效的书签将被标记，但不会被自动删除。"
                    }
                    isDarkMode={isDarkMode}
                    isLoading={aiLoading}
                    type={aiModalType}
                    confirmText={aiModalType === 'sort' ? '开始整理' : aiModalType === 'describe' ? '开始优化' : '开始体检'}
                />

                <ConfirmModal
                    key="delete-bm"
                    isOpen={!!deleteId}
                    onClose={() => setDeleteId(null)}
                    onConfirm={executeDelete}
                    title="确认删除？"
                    message="不可撤销。"
                    isDarkMode={isDarkMode}
                />

                <ConfirmModal
                    key="clear-data"
                    isOpen={clearDataModalOpen}
                    onClose={() => setClearDataModalOpen(false)}
                    onConfirm={handleClearDataConfirm}
                    title="⚠️ 危险操作警告"
                    message="这将清空所有书签和分类，且无法恢复！确定要清空并重置系统吗？"
                    isDarkMode={isDarkMode}
                />

                <SettingsModal
                    isOpen={isSettingsOpen}
                    onClose={() => setIsSettingsOpen(false)}
                    isDarkMode={isDarkMode}
                    setDarkMode={setIsDarkMode}
                    bgImage={bgImage}
                    setBgImage={setBgImage}
                    isAutoTheme={isAutoTheme}
                    setAutoTheme={setIsAutoTheme}
                    hideInbox={hideInbox}
                    setHideInbox={setHideInbox}
                    inboxCount={(() => {
                        const inbox = categories.find((c: Category) =>
                            c.name.toLowerCase() === 'inbox' ||
                            c.name === '待整理' ||
                            c.name === '未分类'
                        );
                        // Debug log to help diagnose consistency issues
                        // console.log('[Settings] Inbox found:', inbox?.name, 'Count:', inbox?.bookmark_count);
                        return inbox ? inbox.bookmark_count : 0;
                    })()}
                />
            </main>
        </div>
    );
}
