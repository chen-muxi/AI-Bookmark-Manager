'use client';

import { X, Sparkles, Activity, Loader2, Wand2, Check } from 'lucide-react';
import { useEffect, useState } from 'react';

interface AIModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    message?: string;
    isDarkMode: boolean;
    isLoading?: boolean;
    onConfirm?: (options?: any) => void;
    confirmText?: string;
    type?: 'sort' | 'check' | 'describe';
}

export default function AIModal({
    isOpen,
    onClose,
    title,
    message,
    isDarkMode,
    isLoading,
    onConfirm,
    confirmText = "开始执行",
    type = 'sort'
}: AIModalProps) {
    const [mounted, setMounted] = useState(false);
    const [strictMode, setStrictMode] = useState(false);
    const [processAll, setProcessAll] = useState(false);

    // Optimize States
    const [optCats, setOptCats] = useState(true);
    const [optBms, setOptBms] = useState(true);
    const [shortenTitles, setShortenTitles] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    // Reset state when modal opens
    useEffect(() => {
        if (isOpen) {
            setStrictMode(false);
            setProcessAll(false);

            // Default values for Optimize
            setOptCats(true);
            setOptBms(true);
            setShortenTitles(false);
        }
    }, [isOpen]);

    const handleConfirm = () => {
        if (onConfirm) {
            // Pass options back to parent
            if (type === 'describe') {
                onConfirm({
                    optimize_categories: optCats,
                    optimize_bookmarks: optBms,
                    shorten_titles: shortenTitles
                });
            } else {
                onConfirm({ strict: strictMode, scope: processAll ? 'all' : 'inbox' } as any);
            }
        }
    };

    if (!mounted || !isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div
                className={`w-full max-w-md rounded-2xl shadow-2xl overflow-hidden scale-100 animate-in zoom-in-95 duration-200
          ${isDarkMode ? 'bg-gray-800 border border-gray-700 text-white' : 'bg-white border border-gray-100 text-gray-900'}
        `}
            >
                {/* Header */}
                <div className="p-6 pb-2 flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${isDarkMode ? 'bg-gray-700' : 'bg-gray-100'} 
            ${type === 'sort' ? 'text-blue-500' : type === 'check' ? 'text-emerald-500' : 'text-amber-500'}`}>
                        {isLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : (
                            type === 'sort' ? <Sparkles className="w-6 h-6" /> :
                                type === 'check' ? <Activity className="w-6 h-6" /> :
                                    <Wand2 className="w-6 h-6" />
                        )}
                    </div>
                    <h3 className="text-xl font-bold">{title}</h3>
                    {!isLoading && (
                        <button onClick={onClose} className="ml-auto p-1 rounded-full hover:bg-gray-500/10 transition-colors">
                            <X className="w-5 h-5 opacity-50" />
                        </button>
                    )}
                </div>

                {/* Content */}
                <div className="p-6 pt-2 space-y-4">
                    <p className={`text-sm leading-relaxed ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                        {message}
                    </p>

                    {/* Options for Sort Mode */}
                    {type === 'sort' && !isLoading && (
                        <div className={`p-3 rounded-lg border ${isDarkMode ? 'bg-gray-900/50 border-gray-700' : 'bg-gray-50 border-gray-100'} space-y-3`}>
                            <label className="flex items-center gap-3 cursor-pointer group">
                                <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${strictMode ? 'bg-blue-600 border-blue-600' : 'border-gray-400 dark:border-gray-600 bg-transparent'}`}>
                                    {strictMode && <Check className="w-3 h-3 text-white" />}
                                </div>
                                <input
                                    type="checkbox"
                                    className="hidden"
                                    checked={strictMode}
                                    onChange={(e) => setStrictMode(e.target.checked)}
                                />
                                <div className="flex flex-col">
                                    <span className={`text-sm font-medium ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}>严格整理模式 (仅使用现有分类)</span>
                                    <span className="text-xs text-gray-500">勾选后AI将不再创建新分类，强制把书签归类到现有分类。</span>
                                </div>
                            </label>

                            <label className="flex items-center gap-3 cursor-pointer group">
                                <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${processAll ? 'bg-blue-600 border-blue-600' : 'border-gray-400 dark:border-gray-600 bg-transparent'}`}>
                                    {processAll && <Check className="w-3 h-3 text-white" />}
                                </div>
                                <input
                                    type="checkbox"
                                    className="hidden"
                                    checked={processAll}
                                    onChange={(e) => setProcessAll(e.target.checked)}
                                />
                                <div className="flex flex-col">
                                    <span className={`text-sm font-medium ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}>处理所有书签</span>
                                    <span className="text-xs text-gray-500">勾选后AI将分析所有分类中的现有书签并重新分类。</span>
                                </div>
                            </label>
                        </div>
                    )}

                    {/* Options for Optimize Mode (formerly describe) */}
                    {type === 'describe' && !isLoading && (
                        <div className={`p-3 rounded-lg border ${isDarkMode ? 'bg-gray-900/50 border-gray-700' : 'bg-gray-50 border-gray-100'} space-y-3`}>
                            {/* Option 1: Categories */}
                            <label className="flex items-start gap-3 cursor-pointer group">
                                <div className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center transition-colors ${optCats ? 'bg-amber-500 border-amber-500' : 'border-gray-400 dark:border-gray-600 bg-transparent'}`}>
                                    {optCats && <Check className="w-3 h-3 text-white" />}
                                </div>
                                <input type="checkbox" className="hidden" checked={optCats} onChange={(e) => setOptCats(e.target.checked)} />
                                <div className="flex flex-col">
                                    <span className={`text-sm font-medium ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}>补全分组描述</span>
                                    <span className="text-xs text-gray-500">AI根据分组名称补全分组描述（仅适用于没有描述的分组）</span>
                                </div>
                            </label>

                            {/* Option 2: Bookmarks */}
                            <label className="flex items-start gap-3 cursor-pointer group">
                                <div className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center transition-colors ${optBms ? 'bg-amber-500 border-amber-500' : 'border-gray-400 dark:border-gray-600 bg-transparent'}`}>
                                    {optBms && <Check className="w-3 h-3 text-white" />}
                                </div>
                                <input type="checkbox" className="hidden" checked={optBms} onChange={(e) => setOptBms(e.target.checked)} />
                                <div className="flex flex-col">
                                    <span className={`text-sm font-medium ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}>补全书签描述</span>
                                    <span className="text-xs text-gray-500">AI根据书签名称及链接，补全书签描述（仅适用于没有描述的书签）</span>
                                </div>
                            </label>

                            {/* Option 3: Shorten Titles */}
                            <label className="flex items-start gap-3 cursor-pointer group">
                                <div className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center transition-colors ${shortenTitles ? 'bg-amber-500 border-amber-500' : 'border-gray-400 dark:border-gray-600 bg-transparent'}`}>
                                    {shortenTitles && <Check className="w-3 h-3 text-white" />}
                                </div>
                                <input type="checkbox" className="hidden" checked={shortenTitles} onChange={(e) => setShortenTitles(e.target.checked)} />
                                <div className="flex flex-col">
                                    <span className={`text-sm font-medium ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}>优化书签标题</span>
                                    <span className="text-xs text-gray-500">AI将超过一定字符的书签名称优化的短一些，美观化处理。</span>
                                </div>
                            </label>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className={`p-4 flex justify-end gap-3 border-t ${isDarkMode ? 'border-gray-700 bg-gray-900/50' : 'border-gray-100 bg-gray-50'}`}>
                    <button
                        onClick={onClose}
                        disabled={isLoading}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors
              ${isDarkMode ? 'hover:bg-gray-700 text-gray-300' : 'hover:bg-gray-200 text-gray-600'}
              ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}
            `}
                    >
                        取消
                    </button>
                    {onConfirm && (
                        <button
                            onClick={handleConfirm}
                            disabled={isLoading}
                            className={`px-4 py-2 rounded-lg text-sm font-medium text-white shadow-lg transition-all flex items-center gap-2
                ${isLoading ? 'opacity-70 cursor-wait' : 'hover:scale-105 active:scale-95'}
                ${type === 'sort' ? 'bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500' :
                                    type === 'describe' ? 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500' : // Describe/Optimize Color
                                        'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500'}
              `}
                        >
                            {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                            {confirmText}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
