from database import SessionLocal, engine
from sqlalchemy import text, inspect

def run_migration():
    print("Migrating Database Schema...")
    inspector = inspect(engine)
    columns = [c['name'] for c in inspector.get_columns('categories')]
    
    if 'sort_order' not in columns:
        print("Adding 'sort_order' column to 'categories' table...")
        with engine.connect() as conn:
            conn.execute(text("ALTER TABLE categories ADD COLUMN sort_order INTEGER DEFAULT 0"))
            conn.commit()
            print("Done.")
    else:
        print("'sort_order' column already exists.")

if __name__ == "__main__":
    run_migration()
