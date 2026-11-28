import pytest

import app.database as database
from app.internal.auth import require_user
from app.main import app


@pytest.fixture(autouse=True)
def isolated_database(tmp_path, monkeypatch):
    """Give each test its own schema so module-level clients work on a clean checkout."""
    monkeypatch.setattr(database, "DATABASE_URL", str(tmp_path / "test.db"))
    database.create_tables()


@pytest.fixture(autouse=True)
def bypass_auth_for_existing_tests():
    """Existing API tests predate auth; keep them focused on their own behavior."""
    app.dependency_overrides[require_user] = lambda: {
        "id": "test-user",
        "username": "test",
        "session_version": 1,
    }
    yield
    app.dependency_overrides.pop(require_user, None)
