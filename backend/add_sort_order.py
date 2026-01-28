from database import engine
from sqlalchemy import text

def run_migration():
    print("Attempting to add 'sort_order' column to 'bookmarks' table...")
    with engine.connect() as conn:
        try:
            conn.execute(text("ALTER TABLE bookmarks ADD COLUMN sort_order INTEGER DEFAULT 0"))
            conn.commit()
            print("SUCCESS: Added 'sort_order' column.")
        except Exception as e:
            msg = str(e).lower()
            if "duplicate column" in msg or "already exists" in msg:
                print("INFO: Column 'sort_order' already exists. Skipping.")
            else:
                print(f"ERROR: Migration failed: {e}")

if __name__ == "__main__":
    run_migration()
