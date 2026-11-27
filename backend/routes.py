from datetime import date
from fastapi import APIRouter, Request, Response

from . import inventory
from .commands import Command, Interpretation, provider
from .database import connection
from .schemas import Entry, SaleEntry
from .transactions import record

router = APIRouter(prefix="/api")


@router.post("/commands/interpret", response_model=Interpretation)
def interpret(command: Command, request: Request):
    with connection(request.app.state.path) as db:
        db.execute("PRAGMA query_only = ON")
        return provider.interpret(command, inventory.products(db), inventory.daily(db))


@router.get("/health")
def health(request: Request):
    with connection(request.app.state.path) as db:
        db.execute("SELECT id FROM products LIMIT 1").fetchone()
    return {"status": "ok"}


@router.get("/dashboard")
def dashboard(request: Request):
    with connection(request.app.state.path) as db:
        return inventory.dashboard(db)


@router.get("/products")
def products(request: Request):
    with connection(request.app.state.path) as db:
        return inventory.products(db)


@router.get("/products/{pid}")
def product(pid: str, request: Request):
    with connection(request.app.state.path) as db:
        return inventory.product(db, pid)


@router.get("/sales")
def sales(request: Request):
    with connection(request.app.state.path) as db:
        return inventory.sales(db)


@router.get("/inventory/movements")
def movements(request: Request):
    with connection(request.app.state.path) as db:
        return inventory.rows(db, """SELECT id,product_id AS productId,kind,delta,at
            FROM inventory_movements ORDER BY at DESC,rowid DESC""")


@router.get("/reports/daily")
def report(request: Request, day: date | None = None):
    with connection(request.app.state.path) as db:
        return inventory.daily(db, day)


def save(request, response, entry):
    with connection(request.app.state.path, write=True) as db:
        created = record(db, entry)
        response.status_code = 201 if created else 200
        return inventory.dashboard(db)


@router.post("/sales", status_code=201)
def sell(entry: SaleEntry, request: Request, response: Response):
    return save(request, response, entry)


@router.post("/inventory/restock", status_code=201)
def restock(entry: Entry, request: Request, response: Response):
    return save(request, response, entry)
