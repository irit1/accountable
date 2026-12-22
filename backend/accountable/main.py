"""Local FastAPI application and request boundary."""

import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from sqlalchemy.exc import OperationalError
from starlette.exceptions import HTTPException

from accountable.clock import Clock
from accountable.db import Database
from accountable.errors import ApiError, error_response
from accountable.routers import activities, contacts, dashboard, deals, meta, organizations, pipeline
from accountable.sample_data import initialize


logger = logging.getLogger(__name__)


def local_addresses(port):
    return {f"127.0.0.1:{port}", f"localhost:{port}"}



def create_app(database_path=None, clock=None, frontend_port=None, backend_port=None):
    frontend_port = frontend_port or int(os.environ.get("ACCOUNTABLE_FRONTEND_PORT", "5173"))
    backend_port = backend_port or int(os.environ.get("ACCOUNTABLE_BACKEND_PORT", "8765"))
    allowed_hosts = local_addresses(backend_port) | local_addresses(frontend_port)
    allowed_origins = {f"http://{address}" for address in allowed_hosts}

    @asynccontextmanager
    async def lifespan(app):
        database = Database(database_path)
        try:
            database.migrate()
            initialize(database, clock or Clock())
            app.state.database = database
            app.state.clock = clock or Clock()
            yield
        finally:
            database.close()

    app = FastAPI(title="Accountable", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)

    @app.middleware("http")
    async def local_requests(request: Request, call_next):
        if request.headers.get("host") not in allowed_hosts:
            return error_response(403, "invalid_host", "Use the local Accountable address.")
        if request.url.path.startswith("/api/") and request.method in {"POST", "PATCH", "DELETE"}:
            origin = request.headers.get("origin")
            if origin is not None and origin not in allowed_origins:
                return error_response(403, "invalid_origin", "Use the local Accountable application.")
            if request.method in {"POST", "PATCH"}:
                media_type = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
                if media_type != "application/json":
                    return error_response(400, "invalid_content_type", "Send a JSON request.")
        return await call_next(request)

    @app.exception_handler(ApiError)
    async def application_error(request: Request, exc: ApiError):
        return error_response(exc.status, exc.code, exc.message, exc.fields, **exc.details)

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError):
        errors = exc.errors()
        if any(item["type"] == "json_invalid" for item in errors):
            return error_response(400, "malformed_json", "Send a valid JSON request.")
        fields = {}
        for error in errors:
            location = ".".join(str(part) for part in error["loc"] if part not in {"body", "path", "query"})
            fields[location or "request"] = error["msg"]
        return error_response(422, "invalid_input", "Check the supplied details.", fields)

    @app.exception_handler(HTTPException)
    async def http_error(request: Request, exc: HTTPException):
        if exc.status_code == 404:
            return error_response(404, "not_found", "This record or page could not be found.")
        return error_response(exc.status_code, "request_failed", "The request could not be completed.")

    @app.exception_handler(OperationalError)
    async def database_error(request: Request, exc: OperationalError):
        logger.warning("A database operation failed.")
        if "locked" in str(exc.orig).lower() or "busy" in str(exc.orig).lower():
            return error_response(409, "write_conflict", "Another operation is in progress. Try again.")
        return error_response(503, "database_unavailable", "Accountable could not access its database. Try again.")

    @app.exception_handler(Exception)
    async def unexpected_error(request: Request, exc: Exception):
        logger.error("An unexpected application error occurred (%s).", type(exc).__name__)
        return error_response(500, "internal_error", "Something went wrong. Try again.")

    for router in (meta, organizations, contacts, deals, activities, pipeline, dashboard):
        app.include_router(router.router, prefix="/api")
    return app


app = create_app()
