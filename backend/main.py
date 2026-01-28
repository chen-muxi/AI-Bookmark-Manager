from fastapi import FastAPI, Depends, HTTPException, Query, UploadFile, File, BackgroundTasks, Request, Body, Form
from fastapi.responses import Response
import time
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_
from typing import List, Optional, Dict, Any
import models, schemas
from database import SessionLocal, engine
import os
import re
from http import HTTPStatus
import requests
from bs4 import BeautifulSoup
import dashscope
import concurrent.futures
from datetime import datetime
from utils.icon_fetcher import fetch_icon

# Init Database
models.Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="AI Bookmark Manager API",
    description="AI-powered intelligent bookmark management system API",
    version="1.0.0"
)

# Global Task Status State
# Simple in-memory state for single-worker deployment
AI_TASK_STATUS = {
    "sort": "idle",      # idle, running, completed, failed
    "optimize": "idle",
    "check": "idle"
}

@app.get("/api/system/status")
def get_system_status():
    return AI_TASK_STATUS


# Utilities
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def clean_url(url: str) -> str:
    """Intelligently prepends http/https and preserves parameters."""
    url = url.strip()
    # Check if IP address (Basic regex for IPv4)
    is_ip = re.match(r"^(\d{1,3}\.){3}\d{1,3}", url) or re.match(r"^localhost", url)
    
    if not re.match(r'^https?://', url):
        protocol = "http://" if is_ip else "https://"
        url = protocol + url
    return url

# Startup Event: Seed Categories
@app.on_event("startup")
def startup_event():
    # Lazy Initialization: Do NOT seed default categories automatically.
    # The 'Inbox' will be created on demand when importing or adding bookmarks.
    
    # [New] Ensure Inbox has the correct description (Guide user to use AI)
    db = SessionLocal()
    try:
        inbox = db.query(models.Category).filter(or_(models.Category.name == "Inbox", models.Category.name == "待整理")).first()
        if inbox:
             # Only update if description is generic or empty
             if not inbox.description or inbox.description in ["Auto-created", "Imported Folder", "Imported"]:
                 inbox.description = "暂存此处的新书签。建议点击右上角的 ✨AI整理 按钮，一键自动归类。"
                 db.commit()
    except:
        pass
    finally:
        db.close()

# --- Categories API ---
@app.get("/api/categories", response_model=List[schemas.CategoryResponse])
def read_categories(db: Session = Depends(get_db)):
    # Sort by sort_order ASC, then ID ASC
    categories = db.query(models.Category).order_by(models.Category.sort_order.asc(), models.Category.id.asc()).all()
    return categories

@app.put("/api/categories/reorder", status_code=204)
def reorder_categories(order_ids: List[int], db: Session = Depends(get_db)):
    """
    Update the sort_order of categories based on the provided list of IDs.
    The first ID in the list gets sort_order=0, the second=1, etc.
    """
    try:
        # Fetch all categories involved (opt: or execute individual updates)
        # Using case expression for bulk update or loop?
        # Loop is simpler for < 100 items.
        for index, cat_id in enumerate(order_ids):
            db.query(models.Category).filter(models.Category.id == cat_id).update({"sort_order": index})
        db.commit()
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))
    return

@app.post("/api/categories", response_model=schemas.CategoryResponse)
def create_category(category: schemas.CategoryCreate, db: Session = Depends(get_db)):
    db_cat = models.Category(name=category.name, description=category.description or "")
    try:
        db.add(db_cat)
        db.commit()
        db.refresh(db_cat)
        return db_cat
    except:
        db.rollback()
        # If exists, return existing (Soft handle) usually not hit if UI checks
        existing = db.query(models.Category).filter(models.Category.name == category.name).first()
        if existing: return existing
        raise HTTPException(status_code=400, detail="Error creating category")

@app.put("/api/categories/{category_id}", response_model=schemas.CategoryResponse)
def update_category(category_id: int, category: schemas.CategoryCreate, db: Session = Depends(get_db)):
    db_cat = db.query(models.Category).filter(models.Category.id == category_id).first()
    if not db_cat:
        raise HTTPException(status_code=404, detail="Category not found")
    
    db_cat.name = category.name
    if category.description:
        db_cat.description = category.description
    
    db.commit()
    db.refresh(db_cat)
    return db_cat

@app.delete("/api/categories/{category_id}")
def delete_category(category_id: int, db: Session = Depends(get_db)):
    cat = db.query(models.Category).filter(models.Category.id == category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    
    # Cascade Delete is handled by SQLAlchemy model definition (cascade="all, delete-orphan")
    db.delete(cat)
    db.commit()
    return {"message": "Category and associated bookmarks deleted"}

@app.put("/api/bookmarks/reorder")
def reorder_bookmarks(bookmark_ids: List[int], db: Session = Depends(get_db)):
    """
    Update sort_order for a list of bookmark IDs.
    The order in the list determines the new sort_order (0-indexed).
    """
    for idx, bm_id in enumerate(bookmark_ids):
        bm = db.query(models.Bookmark).filter(models.Bookmark.id == bm_id).first()
        if bm:
            bm.sort_order = idx
    db.commit()
    return {"message": "Reordered successfully"}


# --- Bookmarks API ---
@app.get("/api/bookmarks", response_model=List[schemas.BookmarkResponse])
def get_bookmarks(
    filter_type: str =  Query("latest", enum=["latest", "top", "recent", "category"]),
    category_id: Optional[int] = None,
    q: Optional[str] = None,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    query = db.query(models.Bookmark).options(joinedload(models.Bookmark.category_rel))

    # Search Logic (Global or Combined)
    if q:
        search_term = f"%{q}%"
        query = query.filter(
            or_(
                models.Bookmark.title.ilike(search_term),
                models.Bookmark.url.ilike(search_term),
                models.Bookmark.description.ilike(search_term)
            )
        )

    if filter_type == "category":
        if category_id:
            query = query.filter(models.Bookmark.category_id == category_id)
        # Sort by sort_order for manual ordering, then created_at
        query = query.order_by(models.Bookmark.sort_order.asc(), models.Bookmark.created_at.desc())
    
    elif filter_type == "top":
        query = query.order_by(models.Bookmark.visit_count.desc())
    else: # latest (Refactored to "Recently Visited")
        # Prioritize last_visited, fallback to created_at
        query = query.order_by(models.Bookmark.last_visited_at.desc().nulls_last(), models.Bookmark.created_at.desc())
        
    return query.limit(limit).all()

@app.post("/api/bookmarks", response_model=schemas.BookmarkResponse)
def create_bookmark(bookmark: schemas.BookmarkCreate, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    # 1. Immediate Return Mode (Async Metadata)
    # We set minimal data and return immediately. Background task fills in the rest.

    if not bookmark.title or not bookmark.description:
        try:
            resp = requests.get(bookmark.url, timeout=5)
            soup = BeautifulSoup(resp.content, 'html.parser')
            if not bookmark.title and soup.title:
                bookmark.title = soup.title.string.strip()
        except:
            pass

    # 2. Resolve Category (From Name -> ID)
    # 2. Resolve Category (From Name -> ID)
    cat_name = bookmark.category_name.strip() if bookmark.category_name else "Inbox"
    if not cat_name: cat_name = "Inbox"

    cat = db.query(models.Category).filter(models.Category.name == cat_name).first()
    if not cat:
        # Check aliases
        if cat_name in ["未分类", "Inbox", "New"]:
             cat = db.query(models.Category).filter(models.Category.name == "Inbox").first()
        
        if not cat:
            desc = "Auto-created"
            if cat_name in ["Inbox", "待整理"]:
                desc = "暂存此处的新书签。建议点击右上角的 ✨AI整理 按钮，一键自动归类。"
            cat = models.Category(name=cat_name, description=desc)
            db.add(cat)
            db.commit()
            db.refresh(cat)

    # 3. Create Bookmark (Minimal)
    db_bookmark = models.Bookmark(
        url=bookmark.url,
        title=bookmark.title or bookmark.url, # Fallback to URL initially
        description=bookmark.description,
        category_id=cat.id,
        icon_url=f"https://www.google.com/s2/favicons?domain={bookmark.url.split('/')[2]}&sz=64",
        icon_data=None # Fetch in background
    )
    db.add(db_bookmark)
    db.commit()
    db.refresh(db_bookmark)
    
    # 4. Trigger Background Task
    background_tasks.add_task(fetch_metadata_background, db_bookmark.id)
    
    return db_bookmark

def fetch_metadata_background(bm_id: int):
    """
    Background Task: Fetch Title, Description, and Icon for a new bookmark.
    """
    db = SessionLocal()
    try:
        bm = db.query(models.Bookmark).filter(models.Bookmark.id == bm_id).first()
        if not bm: return
        
        print(f">>> [Async] Fetching metadata for {bm.url}...")
        
        # 1. Fetch Title/Desc
        try:
            resp = requests.get(bm.url, timeout=10, headers={"User-Agent": "Mozilla/5.0"})
            soup = BeautifulSoup(resp.content, 'html.parser')
            
            # Update Title if it was just the URL
            if bm.title == bm.url and soup.title and soup.title.string:
                bm.title = soup.title.string.strip()
                print(f"   - Title found: {bm.title}")
                
            # Update Description if missing
            if not bm.description:
                meta_desc = soup.find('meta', attrs={'name': 'description'}) or soup.find('meta', attrs={'property': 'og:description'})
                if meta_desc:
                    content = meta_desc.get('content')
                    if content:
                        bm.description = content.strip()
                        print(f"   - Desc found: {bm.description[:20]}...")
        except Exception as e:
            print(f"   - Metadata fetch error: {e}")
            
        # 2. Fetch Icon
        try:
            if not bm.icon_data:
                # Try cache first? (Global cache check is tricky in independent session without helper logic)
                # Re-implement simple cache check or just fetch
                 bm.icon_data = fetch_icon(bm.url)
                 if bm.icon_data:
                     print("   - Icon fetched.")
        except Exception as e:
            print(f"   - Icon fetch error: {e}")
            
        db.commit()
        print(f">>> [Async] Finished metadata for {bm.id}")
        
    except Exception as e:
        print(f"Background Metadata Error: {e}")
    finally:
        db.close()


# Helper: Icon Cache
def get_cached_icon(db: Session, url: str) -> Optional[str]:
    """
    Attempts to find an existing icon in the DB for the same domain.
    This avoids re-fetching faivcons for bookmarks sharing the same origin.
    """
    try:
        from urllib.parse import urlparse
        domain = urlparse(url).netloc
        if not domain: return None
        
        # Heuristic: Find any bookmark with same domain and valid icon_data
        candidate = db.query(models.Bookmark).filter(
            models.Bookmark.url.contains(domain),
            models.Bookmark.icon_data.isnot(None)
        ).first()
        
        if candidate:
            return candidate.icon_data
            
    except Exception:
        pass
    return None
    db.refresh(db_bookmark)
    return db_bookmark

@app.delete("/api/bookmarks/{bookmark_id}")
def delete_bookmark(bookmark_id: int, db: Session = Depends(get_db)):
    bm = db.query(models.Bookmark).filter(models.Bookmark.id == bookmark_id).first()
    if not bm:
        raise HTTPException(status_code=404, detail="Bookmark not found")
    db.delete(bm)
    db.commit()
    return {"message": "Deleted"}

@app.put("/api/bookmarks/{bookmark_id}")
def update_bookmark(
    bookmark_id: int, 
    payload: Dict[str, Any] = Body(...), 
    db: Session = Depends(get_db)
):
    # [Debug Log]
    print(f"---- UPDATING BOOKMARK {bookmark_id} ----")
    print(f"Received Payload: {payload}")
    
    # 1. Find existing bookmark
    db_bookmark = db.query(models.Bookmark).filter(models.Bookmark.id == bookmark_id).first()
    if db_bookmark is None:
        raise HTTPException(status_code=404, detail="Bookmark not found")
    
    # 2. Handle category (category_name)
    if 'category_name' in payload:
        cat_name = payload['category_name']
        if cat_name:
            # Find or Create Category
            category = db.query(models.Category).filter(models.Category.name == cat_name).first()
            if not category:
                print(f"Creating new category: {cat_name}")
                category = models.Category(name=cat_name, description="")
                db.add(category)
                db.commit()
                db.refresh(category)
            
            # Update bookmark's category_id
            db_bookmark.category_id = category.id
            
    # 3. Handle other fields (Explicit Allow List)
    allow_fields = ['title', 'url', 'description', 'is_healthy']
    
    # [Optim] Reset Icon Cache if URL is modified
    if 'url' in payload:
        db_bookmark.icon_data = None # Reset to allow re-fetch

    for field in allow_fields:
        if field in payload:
             setattr(db_bookmark, field, payload[field])
    
    # [Fix] Reset Health Status on Edit
    # If user edits the bookmark (fixing URL etc), we assume it's fixed.
    db_bookmark.is_healthy = True
        
    # 4. Commit Save
    try:
        db.commit()
        db.refresh(db_bookmark)
        print("Update success!")
        return db_bookmark
    except Exception as e:
        db.rollback()
        print(f"Database Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/bookmarks/{bookmark_id}/click", response_model=schemas.BookmarkResponse)
def track_click(bookmark_id: int, db: Session = Depends(get_db)):
    bm = db.query(models.Bookmark).filter(models.Bookmark.id == bookmark_id).first()
    if not bm:
        raise HTTPException(status_code=404, detail="Bookmark not found")
    
    bm.visit_count += 1
    bm.last_visited_at = datetime.utcnow()
    
    db.commit()
    db.refresh(bm)
    db.commit()
    db.refresh(bm)
    return bm

import health_check

# Removed duplicate definition of start_health_check
# @app.post("/api/bookmarks/check-health")
# def start_health_check(background_tasks: BackgroundTasks):
#     background_tasks.add_task(health_check.process_health_check)
#     return {"message": "Health check started"}

@app.get("/api/export")
def export_bookmarks(db: Session = Depends(get_db)):
    categories = db.query(models.Category).all()
    
    html = """<!DOCTYPE NETSCAPE-Bookmark-file-1>
<!-- This is an automatically generated file.
     It will be read and overwritten.
     DO NOT EDIT! -->
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
"""
    for cat in categories:
        # Skip Inbox/System categories if empty? No, export all for fidelity.
        html += f'    <DT><H3 ADD_DATE="{int(time.time())}" LAST_MODIFIED="{int(time.time())}">{cat.name}</H3>\n'
        if cat.description:
            safe_cat_desc = cat.description.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            html += f'    <DD>{safe_cat_desc}\n'
        html += '    <DL><p>\n'
        for bm in cat.bookmarks:
            icon_attr = f' ICON="{bm.icon_url}"' if bm.icon_url else ''
            
            # Custom Metadata
            visit_attr = f' VISIT_COUNT="{bm.visit_count}"'
            last_visit_ts = int(bm.last_visited_at.timestamp()) if bm.last_visited_at else 0
            last_visit_attr = f' LAST_VISIT="{last_visit_ts}"' if last_visit_ts > 0 else ''
            
            # Escape XML entities if needed (basic)
            safe_title = bm.title.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            safe_url = bm.url.replace("&", "&amp;").replace('"', "&quot;")
            
            # Create Created At timestamp (fallback to now if missing)
            created_ts = int(bm.created_at.timestamp()) if bm.created_at else int(time.time())
            
            html += f'        <DT><A HREF="{safe_url}" ADD_DATE="{created_ts}"{icon_attr}{visit_attr}{last_visit_attr}>{safe_title}</A>\n'
            
            if bm.description:
                safe_desc = bm.description.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                html += f'        <DD>{safe_desc}\n'
                
        html += '    </DL><p>\n'
        
    html += "</DL><p>"
    
    return Response(
        content=html,
        media_type="text/html",
        headers={"Content-Disposition": "attachment; filename=bookmarks.html"}
    )

@app.post("/api/bookmarks/import")
async def import_bookmarks_html(file: UploadFile = File(...), mode: str = Form("structure"), db: Session = Depends(get_db)):
    try:
        content = await file.read()
        html = content.decode("utf-8", errors="ignore")
        soup = BeautifulSoup(html, "html.parser")

        imported_count = 0
        
        # 2. Iterate all links

        # 2. Iterate all links
        links = soup.find_all("a")
        
        for link in links:
            url = link.get("href")
            if not url: continue
            
            title = link.get_text().strip() or "Untitled"
            final_url = clean_url(url)
            
            category_name = None
            cat_description = None
            
            # --- STRUCTURE PARSING LOGIC ---
            if mode == 'flatten':
                category_name = "待整理"
            else:
                category_name = "Inbox" # Default

                # Look up: A -> DT -> DL -> previous_sibling (H3)
                # Standard Netscape format: 
                # <DT><H3>FolderName</H3>
                # <DL><p> ... bookmarks ... </DL>
                
                # BeautifulSoup traversal
                # We want the DL that contains this link
                # Look up: A -> DT -> DL -> previous_sibling (H3)
                parent_dl = link.find_parent("dl")
                if parent_dl:
                    h3_tag = None
                    
                    # 1. Sibling Search (Standard Netscape / DL inside DT)
                    prev = parent_dl.find_previous_sibling()
                    while prev and prev.name not in ['h3', 'dt']:
                        prev = prev.find_previous_sibling()
                    
                    if prev:
                        h3_tag = prev if prev.name == 'h3' else prev.find('h3')
                    
                    # 2. Parent Search (Nested cases)
                    if not h3_tag and parent_dl.parent:
                        if parent_dl.parent.name == 'dt':
                            # DL inside DT, but sibling search failed (Rare)
                            h3_tag = parent_dl.parent.find('h3')
                            
                        elif parent_dl.parent.name == 'dd':
                            # DL inside DD (Description Wrapper - App Export format)
                            # 1. Extract Description from DD (Text nodes before DL)
                            desc_text = parent_dl.parent.find(text=True, recursive=False)
                            if desc_text:
                                cat_description = desc_text.strip()
                            
                            # 2. Find H3 backwards from DD
                            curr = parent_dl.parent.find_previous_sibling()
                            while curr and curr.name not in ['h3', 'dt']:
                                curr = curr.find_previous_sibling()
                            
                            if curr:
                                h3_tag = curr if curr.name == 'h3' else curr.find('h3')

                    if h3_tag:
                            category_name = h3_tag.get_text().strip()
                                
                            # Attempt to find Category Description
                            if not cat_description:
                                # Logic: <DT><H3>Cat</H3><DD>Desc</DD>
                                # 1. Check sibling of H3
                                dt_sibling = h3_tag.find_next_sibling("dd")
                                # 2. Check sibling of H3's parent (DT)
                                if not dt_sibling and h3_tag.parent and h3_tag.parent.name == 'dt':
                                    dt_sibling = h3_tag.parent.find_next_sibling("dd")
                                
                                if dt_sibling:
                                    cat_description = dt_sibling.get_text().strip()
            
            # Normalize Category Name
            if not category_name: category_name = "Inbox"
            
            # --- Find or Create Category ---
            cat = db.query(models.Category).filter(models.Category.name == category_name).first()
            if not cat:
                default_desc = "Imported Folder"
                if category_name in ["Inbox", "待整理"]:
                     default_desc = "暂存此处的新书签。建议点击右上角的 ✨AI整理 按钮，一键自动归类。"
                cat = models.Category(name=category_name, description=cat_description or default_desc)
                db.add(cat)
                db.commit()
                db.refresh(cat)
            elif cat_description and not cat.description:
                # Update description if missing
                cat.description = cat_description
                db.commit()
            
            # --- Create Bookmark ---
            # Check duplicate URL (Optional: skip if exists? or allow duplicates?)
            # Allowing duplicates for now as per "Import" semantics usually implies adding
            
            # Parse Metadata
            visit_count = int(link.get("visit_count", 0))
            last_visit_ts = float(link.get("last_visit", 0))
            last_visited_at = datetime.fromtimestamp(last_visit_ts) if last_visit_ts > 0 else None
            
            # Parse Description from Sibling DD
            # Structure: <DT><A>...</A> ... <DD>Desc</DD>
            # link parent is DT (usually)
            description = "Imported"
            # Parse Description (Strict)
            # Use find_next_sibling(True) to get the very next TAG.
            # Do NOT use find_next_sibling("dd") as it skips other tags (like next <DT>).
            candidate_dd = None
            
            # 1. Check direct sibling tag
            next_tag = link.find_next_sibling(True)
            if next_tag and next_tag.name == 'dd':
                candidate_dd = next_tag
            
            # 2. Check parent DT sibling (if A is inside DT)
            if not candidate_dd:
                parent_dt = link.find_parent("dt")
                if parent_dt:
                    next_tag_dt = parent_dt.find_next_sibling(True)
                    if next_tag_dt and next_tag_dt.name == 'dd':
                        candidate_dd = next_tag_dt
            
            if candidate_dd:
                # Use strict content extraction to avoid including nested lists/tags
                # Only take direct text nodes
                desc_parts = [str(c) for c in candidate_dd.contents if isinstance(c, str)]
                description = "".join(desc_parts).strip()

            # [Optim] Use Cached Icon if available
            icon_data = get_cached_icon(db, final_url)
            icon_url = f"https://www.google.com/s2/favicons?domain={final_url.split('/')[2]}&sz=64"

            bm = models.Bookmark(
                title=title,
                url=final_url,
                category_id=cat.id,
                description=description,
                visit_count=visit_count,
                last_visited_at=last_visited_at,
                created_at=datetime.utcnow(),
                icon_url=icon_url,
                icon_data=icon_data
            )
            # Use add timestamp if available
            add_date = link.get("add_date")
            if add_date:
                try:
                    bm.created_at = datetime.fromtimestamp(float(add_date))
                except:
                    pass

            db.add(bm)
            imported_count += 1
            
        db.commit()
        return {"message": f"Imported {imported_count} bookmarks via structural parsing.", "count": imported_count}

    except Exception as e:
        print(f"Import Error: {e}")
        raise HTTPException(status_code=500, detail=f"Import failed: {str(e)}")

from fastapi import BackgroundTasks

# --- BACKGROUND TASKS ---
import traceback

def clean_ai_json(raw_text: str) -> str:
    """Extract valid JSON from AI response, handling Markdown and noise."""
    # Remove Markdown
    cleaned = re.sub(r'^```json\s*', '', raw_text, flags=re.MULTILINE)
    cleaned = re.sub(r'^```\s*', '', cleaned, flags=re.MULTILINE)
    # Extract JSON object
    match = re.search(r'(\{.*\})', cleaned, re.DOTALL)
    if match:
        return match.group(1)
    return cleaned.strip()

# --- BACKGROUND TASKS ---
def process_sorting_task(strict_mode: bool = False, scope: str = "inbox"):
    """
    Core logic for auto-sorting bookmarks.
    Executed in background with INDEPENDENT DB SESSION to prevent timeouts and closed loop errors.
    """
    print(f">>> [Task Started] AI Auto-Sort initiated (Strict={strict_mode}, Scope={scope})...")
    db = SessionLocal() # Independent Session
    updated_count = 0
    
    try:
        # --- PREPARE ---
        inbox = db.query(models.Category).filter(models.Category.name == "Inbox").first()
        
        if not inbox:
             # Try legacy names
             inbox = db.query(models.Category).filter(models.Category.name.in_([
                "📥 Inbox", "未分类", "Inbox", "New", "待整理"
            ])).first()

        if not inbox:
            # Lazy Create for Sorting to work
            inbox = models.Category(name="待整理", description="Default container")
            db.add(inbox)
            db.commit()
            db.refresh(inbox)
            print(">>> [Task Info] Created '待整理' for auto-sort.")

        # --- PHASE 0: PRUNE SPARSE CATEGORIES (Skip in Strict Mode or if Scope=All?) ---
        # Actually pruning is dangerous if we are in 'Refile All' mode? 
        # Pruning only checks for auto-generated sparse categories.
        # Let's keep it safe: Only prune if user didn't ask for Strict Mode (implying careful control).
        
        if not strict_mode:
            print(">>> [Phase 0] Pruning sparse categories...")
            core_cats = ["Tech", "Reading", "Tools", "Life", "Inbox", "📥 Inbox", "未分类", "Misc", "Entertainment", "待整理"]
            
            # 1. Fetch Candidates for Pruning
            candidates = db.query(models.Category).filter(models.Category.id != inbox.id).all()
            
            for cat in candidates:
                if cat.name in core_cats or "Auto-generated" not in (cat.description or ""):
                    continue
                
                # Count bookmarks
                count = db.query(models.Bookmark).filter(models.Bookmark.category_id == cat.id).count()
                if count < 3:
                    print(f"   - Pruning: {cat.name} ({count} items)")
                    db.query(models.Bookmark).filter(models.Bookmark.category_id == cat.id).update({models.Bookmark.category_id: inbox.id})
                    db.delete(cat)
            
            db.commit()
            db.expire_all() # Critical: Clear session cache to avoid "ObjectDeletedError"
        
        
        # Check Inbox (Refresh from DB)
        inbox = db.query(models.Category).filter(models.Category.name.in_(["📥 Inbox", "未分类", "Inbox", "New", "待整理"])).first()
        
        # SCOPE FILTERING
        if scope == 'all':
             bookmarks = db.query(models.Bookmark).all()
             print(f">>> [Task Info] Processing ALL {len(bookmarks)} bookmarks.")
        else:
             bookmarks = db.query(models.Bookmark).filter(models.Bookmark.category_id == inbox.id).all()
             print(f">>> [Task Info] Processing INBOX {len(bookmarks)} bookmarks.")
        
        if not bookmarks:
            print(">>> [Task Info] No bookmarks to sort.")
            return
            
        
        # --- PHASE 1: MATCH EXISTING ---
        print(">>> [Phase 1] Matching existing categories...")
        
        # 2. Re-fetch Valid Categories (Fresh List)
        existing_cats = db.query(models.Category).filter(models.Category.id != inbox.id).all()
        existing_cat_map = {c.name.lower(): c for c in existing_cats}
        cat_names = ", ".join([c.name for c in existing_cats])
        
        import json
        
        if existing_cats:
            batch_size = 10 
            for i in range(0, len(bookmarks), batch_size):
                batch = bookmarks[i:i+batch_size]
                if not batch: break

                items_str = ""
                for idx, b in enumerate(batch):
                    items_str += f"{idx+1}. {b.title} ({b.url}) - {b.description}\n"
                    
                prompt = f"""
                Task: Assign these bookmarks to an EXISTING category from this list: [{cat_names}].
                If NO suitable match found, return "Inbox".
                Bookmarks:
                {items_str}
                Return JSON only: {{ "1": "Tech", "2": "Inbox" }}
                """
                
                try:
                    response = dashscope.Generation.call(
                        model='qwen-turbo',
                        messages=[{'role': 'user', 'content': prompt}],
                        result_format='message',
                        api_key=os.getenv("DASHSCOPE_API_KEY")
                    )
                    
                    if response.status_code == HTTPStatus.OK:
                        content = response.output.choices[0].message.content
                        json_str = clean_ai_json(content)
                        result = json.loads(json_str)
                        
                        for idx_str, cat_name in result.items():
                            idx = int(idx_str) - 1
                            if idx < 0 or idx >= len(batch): continue
                            
                            target_cat = existing_cat_map.get(cat_name.strip().lower())
                            if target_cat:
                                batch[idx].category_id = target_cat.id
                                updated_count += 1
                        db.commit()
                except Exception as e:
                    print(f"   [Phase 1 Error] {e}")

        # --- PHASE 2: CLUSTER RESIDUALS ---
        residuals = []
        if not strict_mode:
            residuals = db.query(models.Bookmark).filter(models.Bookmark.category_id == inbox.id).all()

        if residuals:
            print(f">>> [Phase 2] Clustering {len(residuals)} residual items...")
            cluster_batch_size = 15
            
            system_prompt = """
            你是一名极简主义的图书管理员。你的目标是**减少**分类数量，将书签归并到宽泛的大类中。
            核心原则 (Strict Rules):
            
            1. 严禁细分： 不要创建具体的子话题分类。
               错误示例：'Python教程', 'React组件', '字体资源', '游戏攻略', 'AI绘画'
               正确示例：'技术', '技术', '设计', '游戏', '技术'
            
            2. 优先合并： 必须优先使用以下通用大类：
               [科技, 设计, 娱乐, 购物, 工具, 阅读, 资源, 办公, 生活, 学习, 金融, 游戏]
            
            3. 极少新建： 只有当书签完全无法归入上述大类时，才允许创建新分类（且新分类必须是宽泛的，如 '医疗'）。
            
            4. 数量限制： 这一次处理中，不要返回超过 5 个不同的分类名称。
            
            5. 描述要求： 描述要简洁，解释该大类包含的内容（中文，20字以内）。
            
            输出格式 (JSON Only): 
            { 
              "assignments": { "bookmark_id": "Broad Category Name" }, 
              "descriptions": { "Broad Category Name": "包含xxx与xxx的综合分类" } 
            }
            """
            
            for i in range(0, len(residuals), cluster_batch_size):
                batch = residuals[i:i+cluster_batch_size]
                if not batch: break
                
                items_str = ""
                for b in batch:
                    items_str += f"ID:{b.id} | Title:{b.title} | URL:{b.url}\n"
                
                try:
                    response = dashscope.Generation.call(
                        model='qwen-plus',
                        messages=[
                            {'role': 'system', 'content': system_prompt},
                            {'role': 'user', 'content': items_str}
                        ],
                        result_format='message',
                        api_key=os.getenv("DASHSCOPE_API_KEY")
                    )
                    
                    if response.status_code == HTTPStatus.OK:
                        content = response.output.choices[0].message.content
                        json_str = clean_ai_json(content)
                        
                        try:
                            data = json.loads(json_str)
                            assignments = data.get("assignments", {})
                            descriptions = data.get("descriptions", {})
                            
                            # Fallback
                            if not assignments and isinstance(data, dict) and "assignments" not in data:
                                assignments = data

                            # Refresh cache
                            current_cats = db.query(models.Category).all()
                            cat_cache = {c.name.lower(): c for c in current_cats}
                            
                            phase2_count = 0
                            
                            for bm_id_str, new_cat_name in assignments.items():
                                # Fix: Clean ID string to remove non-digit characters (e.g. "ID:123" -> "123")
                                clean_id = re.sub(r'\D', '', str(bm_id_str))
                                if not clean_id: continue
                                bm_id = int(clean_id)
                                new_cat_name_clean = new_cat_name.strip()
                                lower_name = new_cat_name_clean.lower()
                                
                                if lower_name in ['inbox', 'uncategorized', '未分类', '待整理']: continue

                                bm = next((b for b in batch if b.id == bm_id), None)
                                if not bm: continue
                                
                                if lower_name in cat_cache:
                                    target_cat = cat_cache[lower_name]
                                else:
                                    desc = descriptions.get(new_cat_name_clean, "AI 自动生成的智能分组")
                                    target_cat = models.Category(name=new_cat_name_clean, description=desc)
                                    db.add(target_cat)
                                    db.commit()
                                    db.refresh(target_cat)
                                    cat_cache[lower_name] = target_cat
                                    print(f"   [New Category] {new_cat_name_clean}: {desc}")
                                
                                bm.category_id = target_cat.id
                                phase2_count += 1
                            
                            db.commit()
                            updated_count += phase2_count
                            
                        except json.JSONDecodeError:
                            print(f"   [Phase 2 JSON Error] Content: {content}")
                            
                except Exception as e:
                    print(f"   [Phase 2 Error] {e}")

        print(f">>> [Task Success] Auto-sort complete. Modified {updated_count} bookmarks.")

    except Exception as e:
        print(f">>> [Task Critical Error] {str(e)}")
        traceback.print_exc()
        db.rollback()
    finally:
        db.close()
        print(">>> [Task Finished] Session closed.")


def wrap_task(task_type: str, func, *args, **kwargs):
    """Wrapper to update global status state around a task."""
    try:
        AI_TASK_STATUS[task_type] = "running"
        func(*args, **kwargs)
        AI_TASK_STATUS[task_type] = "completed"
    except Exception as e:
        print(f"Task {task_type} failed: {e}")
        AI_TASK_STATUS[task_type] = "failed"

def process_optimization_task(
    db: Session, 
    optimize_categories: bool = True,
    optimize_bookmarks: bool = True,
    shorten_titles: bool = False
):
    """
    Background Task: optimize library content (descriptions and titles).
    """
    print(f">>> [Task Start] Optimization: Cats={optimize_categories}, BMs={optimize_bookmarks}, Shorten={shorten_titles}")
    from sqlalchemy import or_
    import json
    import re
    from http import HTTPStatus
    from concurrent.futures import ThreadPoolExecutor
    from utils.metadata_fetcher import fetch_meta_data
    
    try:
        # --- 1. Optimize Categories ---
        if optimize_categories:
            cats = db.query(models.Category).filter(
                or_(models.Category.description == None, models.Category.description == "")
            ).all()
            
            if cats:
                print(f">>> [Opt] Found {len(cats)} categories without description.")
                cat_prompt = """
                Task: Write a concise Chinese description (10-20 chars) for each category based on its name.
                Input: id:name
                Output JSON: {"id": "description"}
                """
                
                # Batch process categories (though likely few)
                cat_batch_size = 20
                for i in range(0, len(cats), cat_batch_size):
                    batch = cats[i:i+cat_batch_size]
                    items_str = "\n".join([f"ID:{c.id} | Name:{c.name}" for c in batch])
                    
                    try:
                        response = dashscope.Generation.call(
                            model='qwen-turbo',
                            messages=[
                                {'role': 'system', 'content': cat_prompt},
                                {'role': 'user', 'content': items_str}
                            ],
                            result_format='message',
                            api_key=os.getenv("DASHSCOPE_API_KEY")
                        )
                        if response.status_code == HTTPStatus.OK:
                            content = response.output.choices[0].message.content
                            json_str = clean_ai_json(content)
                            data = json.loads(json_str)
                            
                            for cid_str, desc in data.items():
                                clean_cid = re.sub(r'\D', '', str(cid_str))
                                if not clean_cid: continue
                                cid = int(clean_cid)
                                cat = next((c for c in batch if c.id == cid), None)
                                if cat: 
                                    cat.description = desc
                                    print(f"   [Cat Opt] {cat.name} -> {desc}")
                            db.commit()
                    except Exception as e:
                        print(f"   [Cat Error] {e}")

        # --- 2. Optimize Bookmarks (Descriptions) ---
        if optimize_bookmarks:
            targets = db.query(models.Bookmark).filter(
                or_(
                    models.Bookmark.description == None, 
                    models.Bookmark.description == "",
                    models.Bookmark.description == "Imported"
                )
            ).all()
            
            if targets:
                print(f">>> [Opt] Found {len(targets)} bookmarks without description.")
                batch_size = 8
                updated_count = 0
                
                for i in range(0, len(targets), batch_size):
                    batch = targets[i:i+batch_size]
                    print(f"   [Batch {i//batch_size + 1}] Scraping metadata for {len(batch)} items...")
                    
                    # Parallel Scraping
                    scraped_data = {} 
                    def scrape_task(bm):
                        try:
                            meta = fetch_meta_data(bm.url)
                            info = ""
                            if meta.get('title'): info += f"Page Title: {meta['title']}. "
                            if meta.get('description'): info += f"Meta Desc: {meta['description']}"
                            return bm.id, info
                        except:
                            return bm.id, ""

                    with ThreadPoolExecutor(max_workers=8) as executor:
                        futures = [executor.submit(scrape_task, bm) for bm in batch]
                        for future in futures:
                            bid, info = future.result()
                            if info: scraped_data[bid] = info

                    items_str = ""
                    for b in batch:
                        context = scraped_data.get(b.id, "No scraped info.")[:300] 
                        items_str += f"ID:{b.id} | Title:{b.title} | URL:{b.url} | Context: {context}\n"
                        
                    prompt = """
                    Task: Write a high-quality, concise Chinese summary (1 sentence, <60 chars) for each bookmark.
                    Use Context primarily. If empty, infer from Title/URL.
                    Output JSON Key-Value pairs: { "id": "description" }
                    """
                    
                    try:
                        response = dashscope.Generation.call(
                            model='qwen-turbo',
                            messages=[
                                {'role': 'system', 'content': prompt},
                                {'role': 'user', 'content': items_str}
                            ],
                            result_format='message',
                            api_key=os.getenv("DASHSCOPE_API_KEY")
                        )
                        
                        if response.status_code == HTTPStatus.OK:
                            data = json.loads(clean_ai_json(response.output.choices[0].message.content))
                            for bm_id_str, desc in data.items():
                                clean_id = re.sub(r'\D', '', str(bm_id_str))
                                if not clean_id: continue
                                bm_id = int(clean_id)
                                bm = next((b for b in batch if b.id == bm_id), None)
                                if bm:
                                    bm.description = desc
                                    updated_count += 1
                                    print(f"     -> {bm.title[:15]}... : {desc}")
                            db.commit()
                    except Exception as e:
                        print(f"   [Desc Error] {e}")

        # --- 3. Shorten Titles ---
        if shorten_titles:
            long_bms = [b for b in db.query(models.Bookmark).all() if len(b.title) > 30] # Threshold 30
            if long_bms:
                print(f">>> [Opt] Found {len(long_bms)} long titles to shorten.")
                batch_size = 15
                
                for i in range(0, len(long_bms), batch_size):
                    batch = long_bms[i:i+batch_size]
                    items_str = "\n".join([f"ID:{b.id} | Title:{b.title}" for b in batch])
                    
                    prompt = """
                    Task: Shorten bookmark titles to be concise, aesthetic, and descriptive (<20 chars).
                    Remove SEO keywords, site names, and fluff. Keep the core subject.
                    Input: ID: Title
                    Output format: Single JSON Object covering ALL items.
                    Example: { "123": "New Title", "124": "Another Title" }
                    """
                    
                    try:
                        response = dashscope.Generation.call(
                            model='qwen-turbo',
                            messages=[
                                {'role': 'system', 'content': prompt},
                                {'role': 'user', 'content': items_str}
                            ],
                            result_format='message',
                            api_key=os.getenv("DASHSCOPE_API_KEY")
                        )
                        
                        if response.status_code == HTTPStatus.OK:
                            raw_content = response.output.choices[0].message.content
                            try:
                                data = json.loads(clean_ai_json(raw_content))
                                for bm_id_str, new_title in data.items():
                                    clean_id = re.sub(r'\D', '', str(bm_id_str))
                                    if not clean_id: continue
                                    bm_id = int(clean_id)
                                    bm = next((b for b in batch if b.id == bm_id), None)
                                    if bm and new_title:
                                        old_t = bm.title
                                        bm.title = new_title
                                        print(f"     -> [Title] {old_t[:15]}... -> {new_title}")
                                db.commit()
                            except Exception as json_err:
                                print(f"   [Title JSON Error] {json_err}")
                                print(f"   [Raw Content] {raw_content}")

                    except Exception as e:
                        print(f"   [Title Error] {e}")

        print(">>> [Task Success] Optimization complete.")

    except Exception as e:
        print(f">>> [Task Critical Error] {str(e)}")
        # traceback.print_exc()
    finally:
        db.close()

@app.post("/api/bookmarks/optimize")
async def optimize_library(request: schemas.OptimizeRequest, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    background_tasks.add_task(
        wrap_task,
        "optimize",
        process_optimization_task, 
        db=db, 
        optimize_categories=request.optimize_categories,
        optimize_bookmarks=request.optimize_bookmarks,
        shorten_titles=request.shorten_titles
    )
    return {"message": "Optimization task started in background"}




@app.post("/api/bookmarks/autosort")
def start_auto_sort(request: schemas.AutoSortRequest, background_tasks: BackgroundTasks):
    # Pass function reference and Arguments
    background_tasks.add_task(wrap_task, "sort", process_sorting_task, strict_mode=request.strict_mode, scope=request.scope)
    return {"message": "Sorting started in background"}

@app.post("/api/bookmarks/check-health")
def start_health_check(background_tasks: BackgroundTasks):
    background_tasks.add_task(wrap_task, "check", health_check.process_health_check)
    return {"message": "Health check started"}

@app.post("/api/fix-icons")
def fix_icons(db: Session = Depends(get_db)):
    # Increase batch size since we are doing parallel processing
    batch_size = 20
    bookmarks = db.query(models.Bookmark).filter(models.Bookmark.icon_data == None).limit(batch_size).all()
    
    updated_count = 0
    print(f"Starting parallel batch fix for {len(bookmarks)} bookmarks...")
    
    # Helper for parallel execution
    def process_url(url):
        try:
            return url, fetch_icon(url)
        except Exception as e:
            print(f"Error fetching {url}: {e}")
            return url, None

    # Execute efficiently
    results = {}
    to_fetch = []

    # 1. Try Cache First
    for bm in bookmarks:
        cached = get_cached_icon(db, bm.url)
        if cached:
             results[bm.url] = cached
             # print(f"-> Cache Hit: {bm.url}")
        else:
             to_fetch.append(bm)

    # 2. Fetch Remote for Remainder
    if to_fetch:
        print(f"Fetching remote icons for {len(to_fetch)} bookmarks...")
        from concurrent.futures import ThreadPoolExecutor
        with ThreadPoolExecutor(max_workers=10) as executor:
            future_to_url = {executor.submit(process_url, bm.url): bm.url for bm in to_fetch}
            for future in future_to_url:
                url, icon_data = future.result()
                results[url] = icon_data

    # Update DB in main thread
    for bm in bookmarks:
        icon_data = results.get(bm.url)
        if icon_data:
            bm.icon_data = icon_data
            updated_count += 1
            print(f"-> Success: {bm.url}")
        else:
            # Mark as failed to prevent re-fetching (but use a flag distinct from None)
            bm.icon_data = "failed"
            print(f"-> Failed: {bm.url}")

    db.commit()
    db.expire_all() # Force refresh of session data
    
    # Calculate remaining count for frontend progress
    remaining = db.query(models.Bookmark).filter(models.Bookmark.icon_data == None).count()
    
    return {
        "processed": len(bookmarks),
        "success": updated_count,
        "failed": len(bookmarks) - updated_count,
        "remaining": remaining,
        "message": f"Batch complete. Success: {updated_count}, Failed: {len(bookmarks) - updated_count}. Remaining: {remaining}"
    }

# --- AI Analysis ---
@app.post("/api/ai/analyze", response_model=schemas.AIResponse)
def analyze_screenshot(request: schemas.AIRequest, db: Session = Depends(get_db)):
    api_key = os.getenv("DASHSCOPE_API_KEY")
    if not api_key:
        # Mock Response
        return schemas.AIResponse(
            title="Mock Title", 
            url="https://example.com", 
            category="未分类", 
            summary="API Key missing."
        )

    # Contextual Categories
    categories = db.query(models.Category).all()
    cat_context = "\n".join([f"- {c.name}: {c.description or ''}" for c in categories])

    prompt = f"""
    Analyze this web page screenshot.
    1. Extract Title and URL (full).
    2. Summarize content (Chinese, concise, max 30 chars).
    3. Pick the BEST category from this list:
    {cat_context}
    If no match, use "未分类".
    
    Return JSON: {{ "title": "...", "url": "...", "category": "CategoryName", "summary": "..." }}
    """
    
    try:
        messages = [
            {"role": "system", "content": [{"text": "You are a helpful assistant."}]},
            {"role": "user", "content": [
                {"image": request.screenshot},
                {"text": prompt}
            ]}
        ]
        
        response = dashscope.MultiModalConversation.call(
            model='qwen-vl-max',
            messages=messages,
            api_key=api_key
        )
        
        if response.status_code == HTTPStatus.OK:
            import json
            text = response.output.choices[0].message.content[0]['text']
            # naive json extraction for robustness
            json_str = text.strip()
            if "```json" in json_str:
                json_str = json_str.split("```json")[1].split("```")[0]
            elif "```" in json_str: # sometimes just ```
                 json_str = json_str.split("```")[1].split("```")[0]
            
            data = json.loads(json_str)
            return schemas.AIResponse(
                title=data.get("title", "Unknown"),
                url=clean_url(data.get("url", "")),
                category=data.get("category", "未分类"),
                summary=data.get("summary", "")
            )
        else:
             print(response)
             raise HTTPException(status_code=500, detail="AI Error")
             
    except Exception as e:
        print(e)
        raise HTTPException(status_code=500, detail=str(e))

@app.delete("/api/system/reset")
def reset_system(db: Session = Depends(get_db)):
    try:
        # 1. Delete all bookmarks
        db.query(models.Bookmark).delete()
        
        # 2. Delete all categories
        db.query(models.Category).delete()
        
        # 3. Valid Lazy Init: Do not create anything.
        
        db.commit()
        return {"message": "System reset successfully. All data cleared."}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Reset failed: {str(e)}")

