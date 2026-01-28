from sqlalchemy import Column, Integer, String, DateTime, Text, ForeignKey, Boolean
from sqlalchemy.orm import relationship
from datetime import datetime
from database import Base

class Category(Base):
    __tablename__ = "categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True)
    description = Column(String, nullable=True)
    sort_order = Column(Integer, default=0)
    
    # Cascade delete bookmarks when category is deleted
    bookmarks = relationship("Bookmark", back_populates="category_rel", cascade="all, delete-orphan")

    @property
    def bookmark_count(self):
        return len(self.bookmarks)

class Bookmark(Base):
    __tablename__ = "bookmarks"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, index=True)
    url = Column(String, index=True)
    description = Column(Text, nullable=True)
    
    # ForeignKey to Category (Nullable=False would strictly enforce it, but for "Uncategorized" logic we can allow null or use default. 
    # Plan says "Auto-create", suggesting strong binding. Let's make it nullable=True for safety but logic will enforce assignment)
    category_id = Column(Integer, ForeignKey("categories.id"))
    
    icon_url = Column(String, nullable=True)
    icon_data = Column(Text, nullable=True) # Base64 encoded icon
    visit_count = Column(Integer, default=0)
    sort_order = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    last_visited_at = Column(DateTime, default=datetime.utcnow)
    
    # Health Check
    is_healthy = Column(Boolean, default=True)
    last_check_status = Column(Integer, nullable=True)

    category_rel = relationship("Category", back_populates="bookmarks")

    @property
    def category_name(self):
        return self.category_rel.name if self.category_rel else None
