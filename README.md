# senior-design-teamname
Yousra Elzamzami - Oct 28 & 29, 2025 
## Goal: 
Build and deploy a fully functional AWS RDS PostgreSQL backend, integrating a cloud-hosted database with our FastAPI application via SQLAlchemy ORM. 

## Updated and Polished ER Diagram Based on Revision 
<img width="1610" height="1106" alt="Database ER" src="https://github.com/user-attachments/assets/dc716955-1072-40f3-9b2e-ef5676a5b160" />

## Set Up AWS RDS * Free Tier (Temporarily) * 
- Created a PostgreSQL RDS instance (pocketpantry-db) in AWS.
- Configured inbound rules for public access on port 5432.
- Connected successfully through terminal (psql) and verified instance.
- Created a dedicated database (pocketpantry) inside the instance.
<img width="1162" height="245" alt="Screenshot 2025-10-29 at 12 58 43 AM" src="https://github.com/user-attachments/assets/56cfea5c-d74f-47a8-8e86-ea8fec33f18b" />

## FastAPI + Database Integration 
To connect our AWS RDS PostgreSQL instance to the FastAPI backend, I created three files that handle different layers of database setup and communication: 

### rds_db.py 
- Handles the connection between FastAPI and AWS RDS.
- Loads credentials from .env using python-dotenv
- Creates the SQLAlchemy engine, SessionLocal, and Base for ORM model inheritance
- Acts as the foundation for all database operations
### models.py 
- Defines all ORM models that map directly to the tables in our ER diagram.
- Each class represents a table (User, PantryItem, Recipe, etc.)
- Relationships (ForeignKey, relationship) same as the connections in the ER diagram 
- Allows easy querying and updates using Python instead of raw SQL (which was initially pushed)

### rds_pgsql.py 
- Serves as the entry point for initializing and testing the backend database connection.
- imports the engine and Base from rds_db.py
- Calls Base.metadata.create_all(bind=engine) to auto-generate all tables in AWS
- Runs on FastAPI using:
  - ```uvicorn backend.db.rds_pgsql:app --reload```

**Initially used a manual schema.sql file but switched to SQLAlchemy ORM for better FastAPI integration** 


Note: .env.example is included in the repo to show the required structure for environment variables without exposing credentials.
Each teammate should create their own .env file (ignored by Git) inside backend/db/ following the example:

```DATABASE_URL: postgresql://USERNAME:PASSWORD@HOST:PORT/DATABASE_NAME```

**Sources Used:**
- https://www.youtube.com/watch?v=398DuQbQJq0 
- https://www.youtube.com/watch?v=YrF6ogY0K1w
- https://docs.sqlalchemy.org/en/20/orm/quickstart.html#some-deletes
- https://fastapi.tiangolo.com/tutorial/security/simple-oauth2/ 
