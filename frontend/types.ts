id: number;
name: string;
description: string;
bookmark_count: number;
}

export interface Bookmark {
    id: number;
    title: string;
    url: string;
    description?: string;
    category_id: number;
    category_rel?: Category;
    visit_count: number;
    last_visited_at?: string;
    icon_url?: string | null;
    icon_data?: string | null; // Base64
    created_at?: string;
    is_healthy?: boolean;
    last_check_status?: number;
}
