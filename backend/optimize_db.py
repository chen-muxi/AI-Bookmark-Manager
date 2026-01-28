from sqlalchemy import text
from database import engine

def create_indexes():
    with engine.connect() as conn:
        print("Checking and creating indexes...")
        
        # List of indexes to create
        # (index_name, table_name, column_name)
        indexes = [
            ("idx_bookmarks_category_id", "bookmarks", "category_id"),
            ("idx_bookmarks_sort_order", "bookmarks", "sort_order"),
            ("idx_bookmarks_visit_count", "bookmarks", "visit_count"),
            ("idx_bookmarks_last_visited", "bookmarks", "last_visited_at"),
            ("idx_categories_sort_order", "categories", "sort_order"),
        ]
        
        for idx_name, table, col in indexes:
            try:
                # Postgres "IF NOT EXISTS" is convenient
                sql = f"CREATE INDEX IF NOT EXISTS {idx_name} ON {table} ({col});"
                conn.execute(text(sql))
                print(f"Verified index: {idx_name}")
            except Exception as e:
                print(f"Error creating {idx_name}: {e}")
                
        # Commit not universally needed for DDL in all drivers but good practice if transaction started
        try:
           conn.commit()
        except:
           pass
           
    print("Database optimization complete.")

if __name__ == "__main__":
    create_indexes()
