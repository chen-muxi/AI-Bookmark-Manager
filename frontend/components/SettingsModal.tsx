import React, { useRef, useState } from 'react';
import { X, Moon, Sun, Image as ImageIcon, Trash2, Lock, RefreshCw, Check, EyeOff } from 'lucide-react';
import { compressImage } from '@/utils/imageCompressor';

interface SettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    isDarkMode: boolean;
    setDarkMode: (isDark: boolean) => void;
    bgImage: string | null;
    setBgImage: (img: string | null) => void;
    isAutoTheme: boolean;              // New
    setAutoTheme: (auto: boolean) => void; // New
    hideInbox: boolean;
    setHideInbox: (val: boolean) => void;
    inboxCount?: number; // New prop
}

export default function SettingsModal({
    isOpen, onClose,
    isDarkMode, setDarkMode,
    bgImage, setBgImage,
    isAutoTheme, setAutoTheme,
    hideInbox, setHideInbox,
    inboxCount = 0
}: SettingsModalProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [isFixing, setIsFixing] = useState(false);
    const [fixStatus, setFixStatus] = useState<'idle' | 'success' | 'error'>('idle');
    const [fixStats, setFixStats] = useState<{ processed: number; success: number; failed: number; remaining: number } | null>(null);

    if (!isOpen) return null;

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
            setIsUploading(true);
            const compressed = await compressImage(file);
            setBgImage(compressed);
        } catch (error) {
            console.error("Image compression failed", error);
            alert("图片处理失败，请重试");
        } finally {
            setIsUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-xl shadow-xl border border-gray-200 dark:border-zinc-800 overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-zinc-800">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white">个性化设置</h2>
                    <button onClick={onClose} className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-white transition-colors">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {/* Content */}
                <div className="p-6 space-y-8">

                    {/* 1. Theme Selection */}
                    <div className="space-y-4">
                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">主题模式</label>

                        {/* Auto Switch */}
                        <div className="flex items-center justify-between bg-gray-50 dark:bg-zinc-800/50 p-3 rounded-lg border border-gray-100 dark:border-zinc-800">
                            <div>
                                <span className="text-sm font-medium text-gray-900 dark:text-gray-200 block">自动跟随日出日落切换</span>
                                <span className="text-xs text-gray-500 dark:text-gray-400">开启后将申请位置权限，根据当地时间切换。</span>
                            </div>
                            <button
                                onClick={() => setAutoTheme(!isAutoTheme)}
                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 ${isAutoTheme ? 'bg-indigo-600' : 'bg-gray-200 dark:bg-zinc-700'
                                    }`}
                            >
                                <span
                                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${isAutoTheme ? 'translate-x-6' : 'translate-x-1'
                                        }`}
                                />
                            </button>
                        </div>

                        {/* Manual Buttons */}
                        <div className="grid grid-cols-2 gap-4 relative">
                            {/* Overlay when disabled */}
                            {isAutoTheme && (
                                <div className="absolute inset-0 z-10 bg-white/50 dark:bg-black/50 backdrop-blur-[1px] rounded-lg flex items-center justify-center cursor-not-allowed">
                                    <div className="bg-white dark:bg-zinc-800 px-3 py-1.5 rounded-full shadow-lg flex items-center gap-2 text-xs font-medium text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-zinc-700">
                                        <Lock className="w-3 h-3" />
                                        系统接管中
                                    </div>
                                </div>
                            )}

                            <button
                                onClick={() => !isAutoTheme && setDarkMode(true)}
                                disabled={isAutoTheme}
                                className={`flex flex-col items-center justify-center gap-2 p-4 rounded-lg border-2 transition-all ${isDarkMode
                                    ? 'border-indigo-600 bg-indigo-50/10 text-indigo-600 dark:text-indigo-400'
                                    : 'border-transparent bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-zinc-700'
                                    }`}
                            >
                                <Moon className="h-6 w-6" />
                                <span className="text-sm font-medium">深色模式</span>
                            </button>
                            <button
                                onClick={() => !isAutoTheme && setDarkMode(false)}
                                disabled={isAutoTheme}
                                className={`flex flex-col items-center justify-center gap-2 p-4 rounded-lg border-2 transition-all ${!isDarkMode
                                    ? 'border-indigo-600 bg-indigo-50 text-indigo-600'
                                    : 'border-transparent bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-zinc-700'
                                    }`}
                            >
                                <Sun className="h-6 w-6" />
                                <span className="text-sm font-medium">浅色模式</span>
                            </button>
                        </div>
                    </div>

                    {/* 2. Background Image */}
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">个性化背景</label>
                            {bgImage && (
                                <button
                                    onClick={() => setBgImage(null)}
                                    className="text-xs text-red-500 hover:text-red-600 flex items-center gap-1"
                                >
                                    <Trash2 className="h-3 w-3" />
                                    移除图片
                                </button>
                            )}
                        </div>

                        <div className="relative group">
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handleFileChange}
                                className="hidden"
                            />

                            {bgImage ? (
                                <div className="relative w-full h-32 rounded-lg overflow-hidden border border-gray-200 dark:border-zinc-700">
                                    <img src={bgImage} alt="Background Preview" className="w-full h-full object-cover" />
                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                        <button
                                            onClick={() => fileInputRef.current?.click()}
                                            className="px-4 py-2 bg-white/20 backdrop-blur-sm rounded-full text-white text-sm font-medium hover:bg-white/30 transition-colors"
                                        >
                                            更换图片
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <button
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={isUploading}
                                    className="w-full h-32 border-2 border-dashed border-gray-300 dark:border-zinc-700 rounded-lg flex flex-col items-center justify-center gap-2 text-gray-500 hover:border-indigo-500 hover:text-indigo-500 dark:hover:border-indigo-400 dark:hover:text-indigo-400 transition-colors bg-gray-50 dark:bg-zinc-800/50"
                                >
                                    {isUploading ? (
                                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600"></div>
                                    ) : (
                                        <>
                                            <ImageIcon className="h-8 w-8 opacity-50" />
                                            <span className="text-sm">点击上传背景图片</span>
                                        </>
                                    )}
                                </button>
                            )}
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                            仅应用于右侧书签区域，建议尺寸 1920x1080。
                        </p>
                    </div>


                    {/* View Options */}
                    <div className="space-y-3 pt-4 border-t border-gray-100 dark:border-zinc-800">
                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">显示设置</label>
                        <div className={`flex items-center justify-between p-3 rounded-lg border transition-colors ${inboxCount > 0 ? 'bg-gray-100 dark:bg-zinc-800 border-gray-200 dark:border-zinc-700 opacity-75' : 'bg-gray-50 dark:bg-zinc-800/50 border-gray-100 dark:border-zinc-800'}`}>
                            <div className="flex items-center gap-2">
                                <EyeOff className="w-4 h-4 text-gray-500" />
                                <div className="flex flex-col">
                                    <span className="text-sm text-gray-600 dark:text-gray-400">隐藏【待整理】分类</span>
                                    <span className="text-xs text-gray-400">
                                        {inboxCount > 0 ? '当前【待整理】内有书签，无法隐藏。' : '只有【待整理】中没有书签时，才能隐藏。'}
                                    </span>
                                </div>
                            </div>
                            <button
                                onClick={() => setHideInbox(!hideInbox)}
                                disabled={inboxCount > 0}
                                className={`w-11 h-6 flex items-center rounded-full transition-colors duration-200 ${inboxCount > 0 ? 'bg-gray-300 dark:bg-zinc-600 cursor-not-allowed' : (hideInbox ? 'bg-indigo-600' : 'bg-gray-200 dark:bg-zinc-700')}`}
                            >
                                <span className={`w-4 h-4 rounded-full bg-white shadow-sm transform transition-transform duration-200 ${hideInbox ? 'translate-x-6' : 'translate-x-1'}`} />
                            </button>
                        </div>
                    </div>

                    {/* 3. Data Management (Fix Icons) */}
                    <div className="space-y-3 pt-4 border-t border-gray-100 dark:border-zinc-800">
                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">数据管理</label>
                        <div className="flex items-center justify-between bg-gray-50 dark:bg-zinc-800/50 p-3 rounded-lg border border-gray-100 dark:border-zinc-800">
                            <div>
                                <span className="text-sm font-medium text-gray-900 dark:text-gray-200 block">修复图标缓存</span>
                                <span className="text-xs text-gray-500 dark:text-gray-400">批量抓取缺失的书签图标 (每次20个)</span>
                            </div>
                            {fixStats && !isFixing ? (
                                <div className="flex flex-col items-end gap-2 my-1">
                                    <div className="flex items-center gap-3 text-[11px] font-medium">
                                        <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 px-1.5 py-0.5 rounded">
                                            <Check className="w-3 h-3" />
                                            成功 {fixStats.success}
                                        </span>
                                        {fixStats.failed > 0 && (
                                            <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20 px-1.5 py-0.5 rounded">
                                                <X className="w-3 h-3" />
                                                失败 {fixStats.failed}
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2">
                                        {fixStats.remaining > 0 ? (
                                            <>
                                                <button
                                                    onClick={() => setFixStats(null)}
                                                    className="px-2 py-1.5 text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                                                >
                                                    稍后继续
                                                </button>
                                                <button
                                                    onClick={async () => {
                                                        try {
                                                            setIsFixing(true);
                                                            const res = await fetch('/api/fix-icons', { method: 'POST' });
                                                            if (res.ok) {
                                                                const data = await res.json();
                                                                setFixStats(data);
                                                            }
                                                        } finally {
                                                            setIsFixing(false);
                                                        }
                                                    }}
                                                    className="px-3 py-1.5 rounded-md text-xs font-semibold bg-indigo-600 text-white shadow-sm hover:bg-indigo-500 hover:shadow-md transition-all flex items-center gap-1.5 active:scale-95"
                                                >
                                                    继续修复
                                                    <span className="bg-white/20 px-1.5 rounded text-[10px] min-w-[20px] text-center">
                                                        {fixStats.remaining}
                                                    </span>
                                                </button>
                                            </>
                                        ) : (
                                            <button
                                                onClick={() => window.location.reload()}
                                                className="px-4 py-1.5 rounded-md text-xs font-semibold bg-emerald-600 text-white shadow-sm hover:bg-emerald-500 transition-all flex items-center gap-1.5"
                                            >
                                                <Check className="w-3.5 h-3.5" />
                                                全部完成，刷新页面
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <button
                                    onClick={async () => {
                                        try {
                                            setIsFixing(true);
                                            setFixStatus('idle');
                                            const res = await fetch('/api/fix-icons', { method: 'POST' });
                                            if (res.ok) {
                                                const data = await res.json();
                                                setFixStats(data);
                                                setFixStatus('success');
                                            } else {
                                                setFixStatus('error');
                                            }
                                        } catch (e) {
                                            setFixStatus('error');
                                        } finally {
                                            setIsFixing(false);
                                        }
                                    }}
                                    disabled={isFixing}
                                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-1.5 min-w-[90px] justify-center ${isFixing
                                        ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400'
                                        : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-900/30 dark:text-indigo-400 dark:hover:bg-indigo-900/50'
                                        }`}
                                >
                                    {isFixing ? (
                                        <>
                                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                            <span>修复中...</span>
                                        </>
                                    ) : (
                                        <>
                                            <RefreshCw className="w-3.5 h-3.5" />
                                            <span>开始修复</span>
                                        </>
                                    )}
                                </button>
                            )}
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
}
