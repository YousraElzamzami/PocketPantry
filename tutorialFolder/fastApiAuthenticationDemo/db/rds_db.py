"""
rds_db.py : Handles the database connection between the PocketPantry FastAPI backend and the PostgreSQL instance hosted on AWS RDS.

- Creates the SQLAlchemy engine (link to AWS RDS)
- Defines SessionLocal for database transactions
- Sets up Base for ORM model inheritance

"""

from sqlalchemy import create_engine 
from sqlalchemy.orm import sessionmaker
from sqlalchemy.ext.declarative import declarative_base
from dotenv import load_dotenv
import os

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")

engine = create_engine(DATABASE_URL)

SessionLocal = sessionmaker(autocommit= False, autoflush = False, bind = engine)

Base = declarative_base()

