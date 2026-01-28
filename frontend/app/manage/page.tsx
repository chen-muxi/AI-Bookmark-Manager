"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Trash2, ExternalLink } from 'lucide-react';
import { Bookmark, Category } from '@/types';
import { timeAgo } from '@/utils/date';

import EditBookmarkModal from '@/components/EditBookmarkModal';
import { Pencil } from 'lucide-react';

export default function ManagePage() {
    const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
    const [categories, setCategories] = useState<Category[]>([]); // Need cats for edit
    const [isLoading, setIsLoading] = useState(true);
    // Edit
    const [editingBookmark, setEditingBookmark] = useState<Bookmark | null>(null);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);

    const fetchBookmarks = async () => {
        setIsLoading(true);
        try {
            const [bmRes, catRes] = await Promise.all([
                fetch('/api/bookmarks?limit=1000'),
                fetch('/api/categories')
            ]);
            if (bmRes.ok) setBookmarks(await bmRes.json());
            if (catRes.ok) setCategories(await catRes.json());
        } catch (e) {
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchBookmarks();
    }, []);

    const [isSorting, setIsSorting] = useState(false);

    // ... handleDelete ...
    const handleDelete = async (id: number) => {
        if (!confirm("Really delete this bookmark?")) return;
        try {
            await fetch(`/api/bookmarks/${id}`, { method: 'DELETE' });
            setBookmarks(bookmarks.filter(b => b.id !== id));
        } catch (e) {
            alert("Error deleting");
        }
    };

    const handleVisit = async (id: number, url: string) => {
        window.open(url, '_blank');
        try {
            await fetch(`/api/bookmarks/${id}/visit`, { method: 'POST' });
            fetchBookmarks();
        } catch (e) { console.error(e); }
    };

    const handleAutoSort = async () => {
        if (!confirm("AI 整理可能需要几分钟，确定开始吗？")) return;

        setIsSorting(true);
        try {
            const res = await fetch('/api/bookmarks/autosort', { method: 'POST' });

            // 针对 504 Gateway Timeout 的特殊处理
            if (res.status === 504) {
                alert("请求已发送！由于书签较多，AI 仍在后台整理中。请过几分钟刷新页面查看结果。");
            } else if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data.detail || "Sorting failed");
            } else {
                alert("整理完成！页面将自动刷新。");
                window.location.reload(); // 简单粗暴但有效，确保看到最新分类
            }
        } catch (error) {
            console.error("Auto-sort error:", error);
            alert("后台正在处理或发生错误，请稍后刷新页面查看。");
        } finally {
            setIsSorting(false);
        }
    };

    // ...

    return (
        <div className="min-h-screen bg-gray-50 p-8 dark:bg-zinc-950">
            {/* ... header ... */}
            <header className="mb-8 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <Link href="/" className="rounded-full p-2 hover:bg-gray-200 dark:hover:bg-zinc-800">
                        <ArrowLeft className="h-6 w-6" />
                    </Link>
                    <h1 className="text-2xl font-bold">Manage Bookmarks</h1>
                </div>
                {/* ... autosort button ... */}
                <button
                    onClick={handleAutoSort}
                    className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                    disabled={isSorting}
                >
                    {isSorting ? 'Sorting...' : '✨ AI Auto-Sort Inbox'}
                </button>
            </header>

            <div className="rounded-xl border border-gray-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
                <table className="w-full text-left text-sm">
                    {/* ... thead ... */}
                    <thead className="bg-gray-50 text-gray-500 dark:bg-zinc-800/50 dark:text-gray-400">
                        <tr>
                            <th className="px-6 py-4 font-medium">Title</th>
                            <th className="px-6 py-4 font-medium">URL</th>
                            <th className="px-6 py-4 font-medium">Category</th>
                            <th className="px-6 py-4 font-medium text-right">Visits</th>
                            <th className="px-6 py-4 font-medium">Last Visited</th>
                            <th className="px-6 py-4 font-medium text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-zinc-800">
                        {bookmarks.map(bm => (
                            <tr key={bm.id} className="group hover:bg-gray-50 dark:hover:bg-zinc-800/50 transition-colors">
                                <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">
                                    <div className="flex items-center gap-3">
                                        {bm.icon_url && <img src={bm.icon_url} className="w-4 h-4" alt="" />}
                                        <button onClick={() => handleVisit(bm.id, bm.url)} className="hover:text-indigo-600 hover:underline">
                                            {bm.title}
                                        </button>
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-gray-500 max-w-[200px] truncate">
                                    {bm.url}
                                </td>
                                <td className="px-6 py-4">
                                    <span className="inline-flex items-center rounded-full bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400">
                                        {bm.category_rel?.name || 'Uncategorized'}
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-right text-gray-500">
                                    {bm.visit_count}
                                </td>
                                <td className="px-6 py-4 text-gray-500 whitespace-nowrap">
                                    {bm.last_visited_at ? timeAgo(bm.last_visited_at) : '-'}
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button
                                            onClick={() => {
                                                setEditingBookmark(bm);
                                                setIsEditModalOpen(true);
                                            }}
                                            className="p-1 text-gray-400 hover:text-gray-600"
                                            title="Edit"
                                        >
                                            <Pencil className="h-4 w-4" />
                                        </button>
                                        <button
                                            onClick={() => handleVisit(bm.id, bm.url)}
                                            className="p-1 text-gray-400 hover:text-indigo-600"
                                            title="Visit"
                                        >
                                            <ExternalLink className="h-4 w-4" />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(bm.id)}
                                            className="p-1 text-gray-400 hover:text-red-600"
                                            title="Delete"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {bookmarks.length === 0 && !isLoading && (
                    <div className="p-8 text-center text-gray-500">No bookmarks found.</div>
                )}
            </div>

            <EditBookmarkModal
                isOpen={isEditModalOpen}
                onClose={() => { setIsEditModalOpen(false); setEditingBookmark(null); }}
                onSuccess={fetchBookmarks}
                bookmark={editingBookmark}
                categories={categories}
            />
        </div>
    );
}
