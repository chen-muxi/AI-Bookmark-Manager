'use client';

import { Edit2, Trash2, AlertTriangle } from 'lucide-react';
import { useState, useEffect } from 'react';
import { formatTimeAgoCN } from '../utils/date';

interface BookmarkCardProps {
    bookmark: any;
    onEdit: (bookmark: any) => void;
    onDelete: (id: number) => void;
    isDarkMode: boolean;
}

export default function BookmarkCard({ bookmark, onEdit, onDelete, isDarkMode }: BookmarkCardProps) {
    // 优先使用数据库缓存的 icon_data
    const [imgSrc, setImgSrc] = useState(
        bookmark.icon_data ||
        `https://www.google.com/s2/favicons?domain=${bookmark.url}&sz=64`
    );
    const [imgError, setImgError] = useState(false);

    // 当 bookmark 更新时重置
    useEffect(() => {
        setImgSrc(
            bookmark.icon_data ||
            `https://www.google.com/s2/favicons?domain=${bookmark.url}&sz=64`
        );
        setImgError(false);
    }, [bookmark]);

    const handleVisit = () => {
        try {
            fetch(`/api/bookmarks/${bookmark.id}/click`, { method: 'POST', keepalive: true }).catch(() => { });
        } catch (e) { }
    };

    // --- Style Logic ---
    const containerClass = `group relative flex flex-col rounded-xl p-4 transition-all duration-300 hover:-translate-y-1 h-full ${isDarkMode
        ? 'bg-gray-800/50 border border-gray-700/50 hover:bg-gray-800 hover:shadow-xl hover:border-blue-500/30'
        : 'bg-white/80 border border-gray-200 hover:bg-white hover:shadow-md'
        }`; // Light mode uses glass-ish effect to let potential background show slightly? or just opaque. User requested "bg-white/80"

    const titleColor = isDarkMode ? 'text-gray-200 group-hover/link:text-blue-400' : 'text-gray-800 group-hover/link:text-blue-600';
    const descColor = isDarkMode ? 'text-gray-500' : 'text-gray-600';

    // Tag Styles
    const tagClass = isDarkMode
        ? 'bg-gray-700/50 text-gray-400 border-gray-700/50'
        : 'bg-gray-100 text-gray-600 border-gray-200';

    // Stat Styles
    const statColor = isDarkMode ? 'text-gray-400' : 'text-gray-500';
    const dividerColor = isDarkMode ? 'text-gray-700' : 'text-gray-300';
    const borderTopColor = isDarkMode ? 'border-gray-700/30' : 'border-gray-100';

    return (
        <div className={`${containerClass} ${bookmark.is_healthy === false ? 'opacity-60 grayscale-[0.8] hover:grayscale-0' : ''}`}>
            {/* Health Badge */}
            {bookmark.is_healthy === false && (
                <div className="absolute top-2 right-2 text-red-500 bg-red-100 dark:bg-red-900/30 dark:text-red-400 text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1 z-10 border border-red-200 dark:border-red-900/50">
                    <AlertTriangle className="w-3 h-3" />
                    <span>{bookmark.last_check_status || '404'}</span>
                </div>
            )}

            {/* 顶部区域：图标 + 标题 */}
            <div className="flex items-start gap-4 mb-3">
                {/* Favicon 容器 */}
                <div className={`shrink-0 w-10 h-10 rounded-lg flex items-center justify-center overflow-hidden border transition-colors ${isDarkMode
                    ? 'bg-zinc-800 border-zinc-700 group-hover:border-blue-900/50'
                    : 'bg-gray-50 border-gray-100 group-hover:border-blue-200'
                    }`}>
                    {!imgError ? (
                        <img
                            src={imgSrc}
                            alt={bookmark.title}
                            className="w-6 h-6 object-contain"
                            onError={() => setImgError(true)}
                        />
                    ) : (
                        <div className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-500 flex items-center justify-center text-xs font-bold">
                            {bookmark.title.charAt(0).toUpperCase()}
                        </div>
                    )}
                </div>
                {/* 标题与链接 */}
                <div className="flex-1 min-w-0 pt-0.5">
                    <a
                        href={bookmark.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={handleVisit}
                        className="block group/link"
                    >
                        <h3 className={`font-medium truncate text-base leading-tight transition-colors ${titleColor} ${bookmark.is_healthy === false ? 'line-through decoration-red-400/50' : ''}`}>
                            {bookmark.title}
                        </h3>
                        <p className={`text-xs truncate mt-1 transition-colors font-mono opacity-80 ${descColor}`}>
                            {new URL(bookmark.url).hostname}
                        </p>
                    </a>
                </div>
            </div>

            {/* 描述文本 */}
            {bookmark.description && (
                <p className={`text-xs line-clamp-2 mb-4 leading-relaxed ${descColor}`}>
                    {bookmark.description}
                </p>
            )}

            {/* 底部信息栏 */}
            <div className={`mt-auto flex items-center justify-between pt-3 border-t ${borderTopColor} ${!bookmark.description ? 'mt-auto' : ''}`}>
                {/* 左侧：分类 + 统计信息 */}
                <div className="flex items-center gap-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium border ${tagClass}`}>
                        {bookmark.category_name || (bookmark.category_rel && bookmark.category_rel.name) || '未分类'}
                    </span>

                    {/* 统计信息 */}
                    <span className={`text-[10px] font-medium flex items-center gap-1 opacity-80 ${statColor}`}>
                        <span>{bookmark.visit_count || 0}次</span>
                        <span className={dividerColor}>•</span>
                        <span>{formatTimeAgoCN(bookmark.last_visited_at)}</span>
                    </span>
                </div>

                {/* 右侧：操作按钮 (默认隐藏，悬停显示) */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200 transform translate-x-2 group-hover:translate-x-0">
                    <button
                        onClick={(e) => { e.preventDefault(); onEdit(bookmark); }}
                        className="p-1.5 text-gray-400 hover:text-blue-500 hover:bg-blue-500/10 rounded-md transition-all"
                        title="编辑"
                    >
                        <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                        onClick={(e) => { e.preventDefault(); onDelete(bookmark.id); }}
                        className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-500/10 rounded-md transition-all"
                        title="删除"
                    >
                        <Trash2 className="w-3.5 h-3.5" />
                    </button>
                </div>
            </div>
        </div>
    );
}
