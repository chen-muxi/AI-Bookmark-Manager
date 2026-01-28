import React, { useState, useEffect, useRef } from 'react';
import { X, ChevronDown } from 'lucide-react';
import { Bookmark } from '@/types';

interface EditBookmarkModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    bookmark: Bookmark | null;
    isDarkMode: boolean;
}

export default function EditBookmarkModal({ isOpen, onClose, onSuccess, bookmark, isDarkMode }: EditBookmarkModalProps) {
    const [formData, setFormData] = useState({
        title: '',
        url: '',
        category_name: '',
        description: ''
    });
    const [categories, setCategories] = useState<string[]>([]);
    const [isCustomCategory, setIsCustomCategory] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showCatDropdown, setShowCatDropdown] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // 1. Initialize form data
    useEffect(() => {
        if (isOpen && bookmark) {
            setFormData({
                title: bookmark.title || '',
                url: bookmark.url || '',
                category_name: bookmark.category_rel?.name || bookmark.category_name || '',
                description: bookmark.description || ''
            });
            setIsCustomCategory(false);
            setShowCatDropdown(false);
        }
    }, [isOpen, bookmark]);

    // 2. Fetch categories
    useEffect(() => {
        if (isOpen) {
            fetch('/api/categories')
                .then(res => res.json())
                .then(data => {
                    const names = Array.isArray(data) ? data.map((c: any) => typeof c === 'string' ? c : c.name) : [];
                    setCategories(names);
                })
                .catch(err => console.error('Failed to load categories', err));
        }
    }, [isOpen]);

    // 3. Click outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setShowCatDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        if (!bookmark) return;

        try {
            const res = await fetch(`/api/bookmarks/${bookmark.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            });

            if (!res.ok) throw new Error('Failed to update');
            onSuccess();
            onClose();
        } catch (error) {
            console.error(error);
            alert('保存失败');
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isOpen || !bookmark) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className={`w-full max-w-md rounded-2xl p-6 shadow-xl border animate-in zoom-in-95 duration-200
                ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100'}
            `}>

                {/* Header */}
                <div className="mb-6 flex items-center justify-between">
                    <h2 className={`text-xl font-semibold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>编辑书签</h2>
                    <button onClick={onClose} className={`rounded-full p-2 transition-colors ${isDarkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-100'}`}>
                        <X className={`h-5 w-5 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                    {/* Title */}
                    <div>
                        <label className={`block text-xs font-medium mb-1.5 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>标题</label>
                        <input
                            type="text"
                            value={formData.title}
                            onChange={e => setFormData({ ...formData, title: e.target.value })}
                            className={`w-full px-3 py-2.5 rounded-lg border text-sm outline-none transition-all
                                ${isDarkMode
                                    ? 'bg-gray-900 border-gray-700 text-white focus:bg-gray-900'
                                    : 'bg-white border-gray-300 text-gray-900 focus:border-indigo-500'}`}
                            required
                        />
                    </div>

                    {/* URL */}
                    <div>
                        <label className={`block text-xs font-medium mb-1.5 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>网址</label>
                        <input
                            type="url"
                            value={formData.url}
                            onChange={e => setFormData({ ...formData, url: e.target.value })}
                            className={`w-full px-3 py-2.5 rounded-lg border text-sm outline-none transition-all
                                ${isDarkMode
                                    ? 'bg-gray-900 border-gray-700 text-white focus:bg-gray-900'
                                    : 'bg-white border-gray-300 text-gray-900 focus:border-indigo-500'}`}
                            required
                        />
                    </div>

                    {/* Category */}
                    <div>
                        <label className={`block text-xs font-medium mb-1.5 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>分类</label>
                        {isCustomCategory ? (
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={formData.category_name}
                                    onChange={e => setFormData({ ...formData, category_name: e.target.value })}
                                    className={`flex-1 px-3 py-2.5 rounded-lg border text-sm outline-none animate-in fade-in
                                        ${isDarkMode
                                            ? 'bg-gray-900 border-indigo-500 text-white'
                                            : 'bg-white border-indigo-500 text-gray-900'}`}
                                    placeholder="输入新分类名称..."
                                    autoFocus
                                />
                                <button
                                    type="button"
                                    onClick={() => { setIsCustomCategory(false); setFormData({ ...formData, category_name: '' }); }}
                                    className={`px-3 rounded-lg border text-sm transition-colors
                                        ${isDarkMode
                                            ? 'bg-gray-800 border-gray-700 text-gray-400 hover:text-white'
                                            : 'bg-gray-100 border-gray-300 text-gray-600 hover:text-gray-900'}`}
                                >
                                    取消
                                </button>
                            </div>
                        ) : (
                            <div className="relative" ref={dropdownRef}>
                                <div
                                    onClick={() => setShowCatDropdown(!showCatDropdown)}
                                    className={`w-full rounded-lg border px-3 py-2.5 text-sm cursor-pointer flex justify-between items-center transition-colors
                                        ${isDarkMode
                                            ? 'bg-gray-900 border-gray-700 text-white hover:border-gray-600'
                                            : 'bg-white border-gray-300 text-gray-900 hover:border-gray-400'}`}
                                >
                                    <span className={formData.category_name ? '' : 'text-gray-400'}>
                                        {formData.category_name || '请选择分类...'}
                                    </span>
                                    <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${showCatDropdown ? 'rotate-180' : ''}`} />
                                </div>

                                {showCatDropdown && (
                                    <div className={`absolute z-10 w-full mt-1 border rounded-xl shadow-xl max-h-60 overflow-y-auto animate-in fade-in zoom-in-95 duration-100
                                        ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
                                        {categories.length > 0 ? categories.map((cat) => (
                                            <div
                                                key={cat}
                                                onClick={() => {
                                                    setFormData({ ...formData, category_name: cat });
                                                    setShowCatDropdown(false);
                                                }}
                                                className={`px-4 py-2 cursor-pointer text-sm
                                                    ${isDarkMode ? 'text-gray-200 hover:bg-gray-700' : 'text-gray-700 hover:bg-gray-100'}`}
                                            >
                                                {cat}
                                            </div>
                                        )) : (
                                            <div className="px-4 py-2 text-gray-400 text-sm">暂无分类</div>
                                        )}
                                        <div className={`h-px my-1 ${isDarkMode ? 'bg-gray-700' : 'bg-gray-100'}`}></div>
                                        <div
                                            onClick={() => {
                                                setIsCustomCategory(true);
                                                setFormData({ ...formData, category_name: '' });
                                                setShowCatDropdown(false);
                                            }}
                                            className="px-4 py-2.5 hover:bg-opacity-80 cursor-pointer text-indigo-500 text-sm font-medium flex items-center gap-2"
                                        >
                                            + 创建新分类
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Description */}
                    <div>
                        <label className={`block text-xs font-medium mb-1.5 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>描述</label>
                        <textarea
                            value={formData.description}
                            onChange={e => setFormData({ ...formData, description: e.target.value })}
                            className={`w-full px-3 py-2.5 rounded-lg border text-sm outline-none h-24 resize-none transition-all
                                ${isDarkMode
                                    ? 'bg-gray-900 border-gray-700 text-white focus:bg-gray-900'
                                    : 'bg-white border-gray-300 text-gray-900 focus:border-indigo-500'}`}
                            placeholder="可选备注..."
                        />
                    </div>

                    <div className={`flex justify-end gap-3 mt-6 pt-2 border-t ${isDarkMode ? 'border-gray-700' : 'border-gray-100'}`}>
                        <button
                            type="button"
                            onClick={onClose}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors
                                ${isDarkMode ? 'text-gray-400 hover:bg-gray-700 hover:text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                        >
                            取消
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="px-6 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium disabled:opacity-50 transition-colors shadow-lg shadow-indigo-500/20"
                        >
                            {isSubmitting ? '保存中...' : '保存更改'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
