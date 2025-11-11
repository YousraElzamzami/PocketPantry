
"""
rds_pgsql.py : Initializes the FastAPI app and connects it to the AWS RDS PostgreSQL database. 

- Imports the SQLAlchemy engine and Base from rds_db.py
- Creates all database tables defined in models (e.g., User)
- Serves as the entry point for verifying the database connection 

""" 
from fastapi import FastAPI
<<<<<<< HEAD
from db.rds_db import engine, Base
from db.models import *
=======
from backend.db.rds_db import engine, Base
from backend.db.models import *
>>>>>>> 3ec0542d73206ca67479e84c40dee825fcc9305f


app = FastAPI() 

Base.metadata.create_all(bind=engine)