'use client';
import { useState, useEffect, useRef } from 'react';
import { X, ArrowLeft, UploadCloud, Camera, Edit3, FileUp, Loader2, ChevronDown } from 'lucide-react';

interface AddBookmarkModalProps {
    isOpen: boolean;
    onClose: () => void;
    onAdd: (bookmark: { url: string; title: string; category_name: string; description?: string }) => Promise<void>;
    onImport: (file: File, mode: 'structure' | 'flatten') => Promise<void>;
    onScreenshot: (file: File) => Promise<{ url?: string; title?: string; category?: string; summary?: string }>;
    initialCategory?: string;
    isDarkMode: boolean; // Added
}

export default function AddBookmarkModal({ isOpen, onClose, onAdd, onImport, onScreenshot, initialCategory, isDarkMode }: AddBookmarkModalProps) {
    const [view, setView] = useState<'MENU' | 'IMPORT' | 'SCREENSHOT' | 'MANUAL'>('MENU');
    const [isLoading, setIsLoading] = useState(false);
    const [importMode, setImportMode] = useState<'structure' | 'flatten'>('structure');

    // Form State
    const [url, setUrl] = useState('');
    const [title, setTitle] = useState('');
    const [category, setCategory] = useState('');
    const [desc, setDesc] = useState('');

    // Category Selector State
    const [categories, setCategories] = useState<string[]>([]);
    const [isCustomCategory, setIsCustomCategory] = useState(false);
    const [showCatDropdown, setShowCatDropdown] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Fetch Categories & Reset on open
    useEffect(() => {
        if (isOpen) {
            setView('MENU');
            setUrl('');
            setTitle('');
            setCategory(initialCategory || ''); // Use initial category
            setDesc('');
            setIsLoading(false);
            setIsCustomCategory(false);
            setShowCatDropdown(false);

            // Fetch categories
            fetch('/api/categories')
                .then(res => res.json())
                .then(data => {
                    // Extract names safely
                    const names = Array.isArray(data) ? data.map((c: any) => typeof c === 'string' ? c : c.name) : [];
                    setCategories(names);
                })
                .catch(err => console.error("Failed to fetch categories", err));
        }
    }, [isOpen, initialCategory]);

    // Handle Click Outside Dropdown
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setShowCatDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleClose = () => {
        setView('MENU');
        onClose();
    };

    // Screenshot Wrapper
    const handleScreenshotWrapper = async (file: File) => {
        setIsLoading(true);
        try {
            const data = await onScreenshot(file);
            if (data) {
                setUrl(data.url || '');
                setTitle(data.title || '');
                setCategory(data.category || '');
                setDesc(data.summary || '');
                setView('MANUAL'); // Go to form for confirmation
            }
        } catch (e) {
            console.error(e);
            alert('识别失败，请重试');
        } finally {
            setIsLoading(false);
        }
    };

    // Manual Submit
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await onAdd({ url, title, category_name: category, description: desc });
            handleClose();
        } catch (e) {
            // Error handling should be done in parent or here? 
            // Parent usually alerts, but we can alert here if needed.
            // Assuming parent throws if failed.
            alert('添加失败');
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="w-full max-w-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">

                {/* Header */}
                <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 sticky top-0 z-10 transition-colors">
                    <div className="flex items-center gap-4">
                        {view !== 'MENU' && (
                            <button
                                onClick={() => setView('MENU')}
                                className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                                title="返回"
                            >
                                <ArrowLeft className="w-5 h-5" />
                            </button>
                        )}
                        <h2 className="text-xl font-bold text-gray-900 dark:text-white tracking-wide">
                            {view === 'MENU' && '添加新书签'}
                            {view === 'IMPORT' && '导入 HTML 书签'}
                            {view === 'SCREENSHOT' && 'AI 截图识别'}
                            {view === 'MANUAL' && '编辑书签详情'}
                        </h2>
                    </div>
                    <button
                        onClick={handleClose}
                        className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                    >
                        <X className="w-6 h-6" />
                    </button>
                </div>

                {/* Content */}
                <div className="p-8 overflow-y-auto flex-1">

                    {/* 1. MENU View */}
                    {view === 'MENU' && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-full">
                            <button onClick={() => setView('IMPORT')} className="flex flex-col items-center justify-center p-8 bg-gray-50 dark:bg-gray-800/40 border border-gray-200 dark:border-gray-700 rounded-xl hover:bg-white dark:hover:bg-gray-800 hover:border-blue-500/50 hover:shadow-lg dark:hover:shadow-none transition-all group h-64">
                                <div className="w-20 h-20 bg-blue-500/10 rounded-full flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                                    <UploadCloud className="w-10 h-10 text-blue-500 dark:text-blue-400" />
                                </div>
                                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">导入书签</h3>
                                <p className="text-sm text-gray-500 dark:text-gray-400 text-center leading-relaxed">支持 Chrome / Edge / Firefox<br />导出的 HTML 文件</p>
                            </button>
                            <button onClick={() => setView('SCREENSHOT')} className="flex flex-col items-center justify-center p-8 bg-gray-50 dark:bg-gray-800/40 border border-gray-200 dark:border-gray-700 rounded-xl hover:bg-white dark:hover:bg-gray-800 hover:border-purple-500/50 hover:shadow-lg dark:hover:shadow-none transition-all group h-64">
                                <div className="w-20 h-20 bg-purple-500/10 rounded-full flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                                    <Camera className="w-10 h-10 text-purple-500 dark:text-purple-400" />
                                </div>
                                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">截图添加</h3>
                                <p className="text-sm text-gray-500 dark:text-gray-400 text-center leading-relaxed">上传网页截图<br />AI 自动提取网址与标题</p>
                            </button>
                            <button onClick={() => setView('MANUAL')} className="flex flex-col items-center justify-center p-8 bg-gray-50 dark:bg-gray-800/40 border border-gray-200 dark:border-gray-700 rounded-xl hover:bg-white dark:hover:bg-gray-800 hover:border-green-500/50 hover:shadow-lg dark:hover:shadow-none transition-all group h-64">
                                <div className="w-20 h-20 bg-green-500/10 rounded-full flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                                    <Edit3 className="w-10 h-10 text-green-500 dark:text-green-400" />
                                </div>
                                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">手动添加</h3>
                                <p className="text-sm text-gray-500 dark:text-gray-400 text-center leading-relaxed">直接填写网址信息<br />最基础的添加方式</p>
                            </button>
                        </div>
                    )}

                    {/* 2. IMPORT View */}
                    {view === 'IMPORT' && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-3">
                                <button
                                    onClick={() => setImportMode('structure')}
                                    className={`p-3 rounded-xl border text-left transition-all ${importMode === 'structure'
                                        ? 'bg-blue-500/10 border-blue-500 text-blue-600 dark:text-blue-400 ring-1 ring-blue-500/50'
                                        : 'bg-gray-50 dark:bg-gray-800/30 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:border-gray-300 dark:hover:border-gray-600'
                                        }`}
                                >
                                    <div className="font-bold text-sm mb-1 text-gray-900 dark:text-white">保留原有分组</div>
                                    <div className="text-xs opacity-60">按HTML原有结构导入</div>
                                </button>
                                <button
                                    onClick={() => setImportMode('flatten')}
                                    className={`p-3 rounded-xl border text-left transition-all ${importMode === 'flatten'
                                        ? 'bg-purple-500/10 border-purple-500 text-purple-600 dark:text-purple-400 ring-1 ring-purple-500/50'
                                        : 'bg-gray-50 dark:bg-gray-800/30 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:border-gray-300 dark:hover:border-gray-600'
                                        }`}
                                >
                                    <div className="font-bold text-sm mb-1 text-gray-900 dark:text-white">全部导入待整理</div>
                                    <div className="text-xs opacity-60">忽略分组，全部放入待整理</div>
                                </button>
                            </div>

                            <div className="flex flex-col items-center justify-center py-10 border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-2xl hover:border-blue-500/50 hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-all relative">
                                <input
                                    type="file"
                                    accept=".html"
                                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                                    onChange={(e) => {
                                        if (e.target.files?.[0]) onImport(e.target.files[0], importMode).then(handleClose);
                                    }}
                                />
                                <FileUp className="w-12 h-12 text-gray-400 dark:text-gray-600 mb-4" />
                                <p className="text-lg text-gray-900 dark:text-gray-300 font-medium mb-1">点击或拖拽上传 HTML 文件</p>
                                <p className="text-sm text-gray-500">
                                    当前模式: <span className={importMode === 'structure' ? 'text-blue-500 dark:text-blue-400' : 'text-purple-500 dark:text-purple-400'}>
                                        {importMode === 'structure' ? '保留原有分组' : '全部导入待整理'}
                                    </span>
                                </p>
                            </div>
                        </div>
                    )}

                    {/* 3. SCREENSHOT View */}
                    {view === 'SCREENSHOT' && (
                        <div className="flex flex-col items-center justify-center h-full min-h-[400px]">
                            {isLoading ? (
                                <div className="text-center">
                                    <Loader2 className="w-12 h-12 text-purple-500 animate-spin mx-auto mb-4" />
                                    <p className="text-gray-900 dark:text-gray-300 text-lg">正在分析截图内容...</p>
                                    <p className="text-gray-500 text-sm mt-2">AI 正在提取 URL、标题和分类信息</p>
                                </div>
                            ) : (
                                <>
                                    <div className="w-full max-w-lg h-64 border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-2xl flex flex-col items-center justify-center hover:border-purple-500/50 relative bg-gray-50 dark:bg-gray-800/20 transition-all">
                                        <input
                                            type="file"
                                            accept="image/*"
                                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                                            onChange={(e) => e.target.files?.[0] && handleScreenshotWrapper(e.target.files[0])}
                                        />
                                        <Camera className="w-12 h-12 text-gray-400 dark:text-gray-600 mb-4" />
                                        <p className="text-gray-900 dark:text-gray-300 font-medium">点击上传截图</p>
                                        <p className="text-xs text-gray-500 mt-2">请确保截图中包含清晰的 URL 地址栏</p>
                                    </div>
                                    <button onClick={() => setView('MANUAL')} className="mt-8 text-sm text-gray-500 hover:text-gray-900 dark:hover:text-white underline">
                                        跳过，直接手动输入
                                    </button>
                                </>
                            )}
                        </div>
                    )}

                    {/* 4. MANUAL View (Form) */}
                    {view === 'MANUAL' && (
                        <form onSubmit={handleSubmit} className="space-y-5 max-w-xl mx-auto py-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-400 mb-1">网址 (URL)</label>
                                <input
                                    type="text"
                                    required
                                    value={url}
                                    onChange={e => setUrl(e.target.value)}
                                    className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-4 py-3 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder-gray-400 dark:placeholder-gray-600"
                                    placeholder="https://example.com"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-400 mb-1">标题</label>
                                <input
                                    type="text"
                                    required
                                    value={title}
                                    onChange={e => setTitle(e.target.value)}
                                    className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-4 py-3 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder-gray-400 dark:placeholder-gray-600"
                                    placeholder="网站名称"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-400 mb-1">分类 <span className="text-red-500">*</span></label>
                                {isCustomCategory ? (
                                    // Custom Input Mode
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            value={category}
                                            onChange={e => setCategory(e.target.value)}
                                            className="flex-1 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-4 py-3 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none animate-in fade-in"
                                            placeholder="输入新分类名称..."
                                            autoFocus
                                        />
                                        <button
                                            type="button"
                                            onClick={() => { setIsCustomCategory(false); setCategory(''); }}
                                            className="px-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                                            title="取消"
                                        >
                                            取消
                                        </button>
                                    </div>
                                ) : (
                                    // Dropdown Select Mode
                                    <div className="relative" ref={dropdownRef}>
                                        <div
                                            onClick={() => setShowCatDropdown(!showCatDropdown)}
                                            className={`w-full bg-gray-50 dark:bg-gray-800 border rounded-lg px-4 py-3 text-gray-900 dark:text-white cursor-pointer flex justify-between items-center transition-colors ${!category ? 'border-amber-500/50' : 'border-gray-200 dark:border-gray-700 hover:border-gray-400 dark:hover:border-gray-600'}`}
                                        >
                                            <span className={category ? 'text-gray-900 dark:text-white' : 'text-gray-500'}>
                                                {category || '请选择分类 (必填)...'}
                                            </span>
                                            <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${showCatDropdown ? 'rotate-180' : ''}`} />
                                        </div>

                                        {showCatDropdown && (
                                            <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl max-h-60 overflow-y-auto animate-in fade-in zoom-in-95 duration-100 ring-1 ring-black/5">
                                                {categories.length > 0 ? categories.map((cat) => (
                                                    <div
                                                        key={cat}
                                                        onClick={() => { setCategory(cat); setShowCatDropdown(false); }}
                                                        className="px-4 py-2 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer text-gray-900 dark:text-gray-200 text-sm"
                                                    >
                                                        {cat}
                                                    </div>
                                                )) : (
                                                    <div className="px-4 py-2 text-gray-500 text-sm">暂无分类</div>
                                                )}
                                                <div className="h-px bg-gray-200 dark:bg-gray-700 my-1"></div>
                                                <div
                                                    onClick={() => { setIsCustomCategory(true); setCategory(''); setShowCatDropdown(false); }}
                                                    className="px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer text-blue-500 dark:text-blue-400 text-sm font-medium flex items-center gap-2"
                                                >
                                                    + 创建新分类
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-400 mb-1">描述 <span className="text-gray-500 dark:text-gray-600 text-xs">(选填)</span></label>
                                <textarea
                                    rows={3}
                                    value={desc}
                                    onChange={e => setDesc(e.target.value)}
                                    className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-4 py-3 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder-gray-400 dark:placeholder-gray-600 resize-none"
                                    placeholder="关于这个网站的备注"
                                />
                            </div>
                            <div className="pt-6">
                                <button
                                    type="submit"
                                    disabled={!category}
                                    className={`w-full font-bold py-3 rounded-xl transition-all shadow-lg ${!category
                                        ? 'bg-gray-200 dark:bg-gray-700 text-gray-400 dark:text-gray-500 cursor-not-allowed'
                                        : 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/20 active:scale-[0.98]'}`}
                                >
                                    保存书签
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}
