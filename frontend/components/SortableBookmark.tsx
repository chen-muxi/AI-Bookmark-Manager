import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface SortableBookmarkProps {
    id: number;
    children: React.ReactNode;
    disabled?: boolean;
}

export function SortableBookmark({ id, children, disabled }: SortableBookmarkProps) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging
    } = useSortable({ id, disabled });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
        height: '100%',
        touchAction: 'none', // Critical for pointer events
        zIndex: isDragging ? 999 : 'auto', // Bring to front
        position: 'relative' as const,
    };

    return (
        <div ref={setNodeRef} style={style} {...attributes} {...listeners} className="h-full">
            {children}
        </div>
    );
}
