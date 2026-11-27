import sqlite3
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from .database import initialize
from .routes import router


@asynccontextmanager
async def lifespan(app):
    app.state.path = initialize()
    yield


app = FastAPI(title="Plant IT Voice", lifespan=lifespan)
app.include_router(router)


@app.exception_handler(sqlite3.OperationalError)
async def database_unavailable(request: Request, exc: Exception):
    return JSONResponse(status_code=503, content={"detail": "Database unavailable. Retry the same request."})


@app.exception_handler(sqlite3.IntegrityError)
async def database_constraint(request: Request, exc: Exception):
    return JSONResponse(status_code=500, content={"detail": "Database consistency check failed. Entry rolled back."})
