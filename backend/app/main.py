from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import settings
from app.database.base import Base
from app.database.connection import engine

from app import models
from app.routers.users import router as users_router
from app.routers.auth import router as auth_router
from app.routers.conversations import router as conversations_router
from app.routers.messages import router as messages_router
from app.routers.websocket import router as websocket_router
from fastapi.middleware.cors import CORSMiddleware

@asynccontextmanager
async def lifespan(app: FastAPI):

    print("Starting Messenger Application...")

    Base.metadata.create_all(bind=engine)

    print("Database tables created successfully!")

    yield

    print("Messenger Application shutting down...")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    debug=settings.DEBUG,
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://192.168.0.101:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(users_router)
app.include_router(auth_router)
app.include_router(conversations_router)
app.include_router(messages_router)
app.include_router(websocket_router)

@app.get("/")
def home():

    return {
        "message": "Messenger Application Backend is running",
        "status": "success"
    }


@app.get("/health")
def health_check():

    return {
        "status": "healthy"
    }


@app.get("/database-test")
def database_test():

    try:

        with engine.connect() as connection:

            result = connection.execute(text("SELECT 1"))

            value = result.scalar()

        return {
            "status": "success",
            "message": "PostgreSQL connected successfully",
            "database": "messenger_db",
            "test_result": value
        }

    except SQLAlchemyError:

        return {
            "status": "error",
            "message": "PostgreSQL connection failed"
        }