from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

# --- Category Schemas ---
class CategoryBase(BaseModel):
    name: str
    description: Optional[str] = None

class CategoryCreate(CategoryBase):
    pass

class CategoryResponse(CategoryBase):
    id: int
    bookmark_count: int = 0
    sort_order: int = 0
    class Config:
        from_attributes = True

# --- Bookmark Schemas ---
class BookmarkBase(BaseModel):
    title: str
    url: str
    description: Optional[str] = None
    icon_url: Optional[str] = None

class BookmarkCreate(BookmarkBase):
    # API now prefers category_name to auto-resolve logic
    category_name: str 

class BookmarkUpdate(BaseModel):
    title: Optional[str] = None
    url: Optional[str] = None
    description: Optional[str] = None
    category_id: Optional[int] = None
    category_name: Optional[str] = None
    is_healthy: Optional[bool] = None 

class BookmarkResponse(BookmarkBase):
    id: int
    category_id: int | None = None
    category_name: str | None = None # Exposed from property
    icon_url: str | None = None
    icon_data: str | None = None # New Field
    sort_order: int = 0
    visit_count: int = 0
    created_at: datetime
    last_visited_at: Optional[datetime]
    is_healthy: Optional[bool] = True
    last_check_status: Optional[int] = None

    class Config:
        from_attributes = True

# --- AI Schemas ---
class AIRequest(BaseModel):
    screenshot: str # Base64 string

class AIResponse(BaseModel):
    title: str
    url: str
    category: str # The suggested category name
    summary: str

class AutoSortRequest(BaseModel):
    strict_mode: bool = False # If True, only use existing categories (no creation)
    scope: str = "inbox" # "inbox" or "all"

class OptimizeRequest(BaseModel):
    optimize_categories: bool = True
    optimize_bookmarks: bool = True
    shorten_titles: bool = False 
