'use client';

import { X, AlertTriangle } from 'lucide-react';
import { useEffect, useState } from 'react';

interface ConfirmModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    title: string;
    message: string;
    isDarkMode: boolean;
}

export default function ConfirmModal({ isOpen, onClose, onConfirm, title, message, isDarkMode }: ConfirmModalProps) {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    if (!mounted || !isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div
                className={`w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden scale-100 animate-in zoom-in-95 duration-200
          ${isDarkMode ? 'bg-gray-800 border border-gray-700 text-white' : 'bg-white border border-gray-100 text-gray-900'}
        `}
            >
                {/* 内容区 */}
                <div className="p-6">
                    <div className="flex items-start gap-4">
                        {/* 图标 */}
                        <div className={`shrink-0 p-3 rounded-full ${isDarkMode ? 'bg-red-500/10 text-red-400' : 'bg-red-50 text-red-600'}`}>
                            <AlertTriangle className="w-6 h-6" />
                        </div>

                        {/* 文字 */}
                        <div className="flex-1">
                            <h3 className="text-lg font-bold mb-2">{title}</h3>
                            <p className={`text-sm leading-relaxed ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                                {message}
                            </p>
                        </div>
                    </div>
                </div>

                {/* 底部按钮 */}
                <div className={`p-4 flex justify-end gap-3 border-t ${isDarkMode ? 'border-gray-700 bg-gray-900/30' : 'border-gray-100 bg-gray-50'}`}>
                    <button
                        onClick={onClose}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors
              ${isDarkMode ? 'hover:bg-gray-700 text-gray-300' : 'hover:bg-gray-200 text-gray-600'}`}
                    >
                        取消
                    </button>
                    <button
                        onClick={onConfirm}
                        className="px-4 py-2 rounded-lg text-sm font-medium bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-500/20 transition-all hover:scale-105 active:scale-95"
                    >
                        确认执行
                    </button>
                </div>
            </div>
        </div>
    );
}
