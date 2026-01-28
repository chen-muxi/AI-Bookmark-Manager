'use client';

import { useState, useEffect } from 'react';
import { X, FolderPlus } from 'lucide-react';

interface AddCategoryModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (name: string, description: string) => void;
    isDarkMode: boolean;
}

export default function AddCategoryModal({ isOpen, onClose, onConfirm, isDarkMode }: AddCategoryModalProps) {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    if (!mounted || !isOpen) return null;

    const handleSubmit = () => {
        if (!name.trim()) return;
        onConfirm(name, description);
        setName('');
        setDescription('');
        onClose();
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div
                className={`w-full max-w-md rounded-2xl shadow-2xl overflow-hidden scale-100 animate-in zoom-in-95 duration-200
          ${isDarkMode ? 'bg-gray-800 border border-gray-700 text-white' : 'bg-white border border-gray-100 text-gray-900'}
        `}
            >
                {/* Header */}
                <div className="p-6 pb-2 flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${isDarkMode ? 'bg-indigo-500/10 text-indigo-400' : 'bg-indigo-50 text-indigo-600'}`}>
                        <FolderPlus className="w-6 h-6" />
                    </div>
                    <h3 className="text-xl font-bold">创建新分类</h3>
                    <button onClick={onClose} className="ml-auto p-1 rounded-full hover:bg-gray-500/10 transition-colors">
                        <X className="w-5 h-5 opacity-50" />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 space-y-4">
                    <div>
                        <label className={`block text-xs font-medium mb-1.5 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>分类名称</label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="例如：学习资料"
                            autoFocus
                            className={`w-full px-3 py-2.5 rounded-lg border text-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all
                ${isDarkMode
                                    ? 'bg-gray-900 border-gray-700 text-white placeholder-gray-600 focus:bg-gray-900'
                                    : 'bg-white border-gray-200 text-gray-900 placeholder-gray-400 focus:border-blue-500'}`}
                        />
                    </div>

                    <div>
                        <label className={`block text-xs font-medium mb-1.5 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>描述 (可选)</label>
                        <textarea
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="这个分类主要存放..."
                            rows={3}
                            className={`w-full px-3 py-2.5 rounded-lg border text-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none
                ${isDarkMode
                                    ? 'bg-gray-900 border-gray-700 text-white placeholder-gray-600 focus:bg-gray-900'
                                    : 'bg-white border-gray-200 text-gray-900 placeholder-gray-400 focus:border-blue-500'}`}
                        />
                    </div>
                </div>

                {/* Footer */}
                <div className={`p-4 flex justify-end gap-3 border-t ${isDarkMode ? 'border-gray-700 bg-gray-900/30' : 'border-gray-100 bg-gray-50'}`}>
                    <button onClick={onClose} className={`px-4 py-2 rounded-lg text-sm font-medium ${isDarkMode ? 'hover:bg-gray-700 text-gray-300' : 'hover:bg-gray-200 text-gray-600'}`}>取消</button>
                    <button
                        onClick={handleSubmit}
                        disabled={!name.trim()}
                        className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                        创建分类
                    </button>
                </div>
            </div>
        </div>
    );
}
