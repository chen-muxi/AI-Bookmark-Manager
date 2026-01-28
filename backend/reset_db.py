from database import SessionLocal, engine, Base
import models
from sqlalchemy import text

def reset_db():
    print("Resetting database...")
    
    # Drop all tables
    Base.metadata.drop_all(bind=engine)
    
    # Create all tables
    Base.metadata.create_all(bind=engine)
    
    # Seed Data
    # db = SessionLocal()
    # default_cats = ["Inbox", "Tech", "Reading", "Tools", "Life", "Design"]
    # 
    # try:
    #     for name in default_cats:
    #         cat = models.Category(name=name, description="Default Category")
    #         db.add(cat)
    #     
    #     db.commit()
    #     print(f"Database reset complete. Seeded {len(default_cats)} categories.")
    # except Exception as e:
    #     print(f"Error seeding database: {e}")
    #     db.rollback()
    # finally:
    #     db.close()
    
    print("Database reset complete. No categories seeded (Lazy Init Mode).")

if __name__ == "__main__":
    confirm = input("This will DELETE ALL DATA. Type 'yes' to continue: ")
    if confirm.lower() == "yes":
        reset_db()
    else:
        print("Cancelled.")
