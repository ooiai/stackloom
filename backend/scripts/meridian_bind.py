"""One-time import into a local Meridian development center."""

import json
import os
import subprocess
import sys
import tempfile
import uuid
from http.client import HTTPConnection
from pathlib import Path
from urllib.parse import urlsplit

BACKEND = Path(__file__).resolve().parents[1]
CENTER = Path(os.environ.get("MERIDIAN_HOME", BACKEND.parents[1] / "meridian"))
PROJECT = os.environ.get("MERIDIAN_PROJECT", BACKEND.parent.name)
LOCAL = BACKEND / ".meridian"


def verify(bundle):
    profile = json.loads((LOCAL / "local-1.json").read_text())
    client = profile["client"]
    identity = json.loads((LOCAL / "local-1.identity").read_text())
    body = {k: client[k] for k in ("scope", "instance", "deployment", "supported")}
    body.update(run_id=uuid.uuid4().hex, build="import-check", status="starting")
    key = (LOCAL / "local-1.secret").read_text().strip()
    http = HTTPConnection("127.0.0.1", 6622, timeout=6)
    try:
        http.request(
            "POST",
            "/internal/v1/config/get",
            json.dumps(body),
            {
                "Content-Type": "application/json",
                "Authorization": "Bearer " + key,
            },
        )
        response = http.getresponse()
        if response.status != 200:
            raise SystemExit(f"Meridian read-back failed (HTTP {response.status})")
        snapshot = json.load(response)
    finally:
        http.close()
    if not (
        identity["names"]["project"] == PROJECT
        and identity["instance"] == client["instance"] == "local-1"
        and identity["deployment"] == client["deployment"] == "local-test"
        and identity["scope"] == snapshot["scope"] == client["scope"]
        and snapshot["deployment"] == "local-test"
        and snapshot["contract"] in client["supported"]
        and snapshot["sets"] == bundle["sets"]
        and profile["deployment"] == bundle["deployment"]
        and profile["resources_sha256"] == bundle["resources_sha256"]
    ):
        raise SystemExit("Meridian read-back mismatch. Do not switch services.")
    print(
        "Verified managed configuration sets and instance settings. Cluster",
        client["scope"]["cluster"],
    )


def main():
    os.umask(0o077)
    if LOCAL.exists():
        raise SystemExit(
            "Local binding already exists. Do not repeat the initial import."
        )
    if not (CENTER / "deploy/binding_identity.py").is_file() or not (CENTER / ".lab/env").is_file():
        raise SystemExit("Set MERIDIAN_HOME to the initialized Meridian checkout with binding identity support.")
    with tempfile.TemporaryDirectory(
        dir="/dev/shm" if Path("/dev/shm").is_dir() else None
    ) as tmp:
        path = Path(tmp) / "bundle.json"
        subprocess.run(
            [
                BACKEND / "target/debug/monolith",
                "meridian-import",
                BACKEND / "config.yml",
                path,
            ],
            check=True,
        )
        bundle = json.loads(path.read_text())
        connections = bundle["sets"]
        if not connections["server"]["debug"] or any(
            urlsplit(connections[k]["url"]).hostname
            not in ("localhost", "127.0.0.1", "::1")
            for k in ("pg-database", "base-database", "redis", "apalis")
        ):
            raise SystemExit(
                "This shortcut only imports local development connections."
            )
        http = HTTPConnection("127.0.0.1", 6622, timeout=4)
        try:
            http.request("GET", "/ready")
            if http.getresponse().status != 200:
                raise SystemExit("Meridian machine API not ready on port 6622")
        finally:
            http.close()
        subprocess.run(
            [
                "sh",
                "-ec",
                '. .lab/env; test "$MERIDIAN_DEPLOYMENT" = local-test; '
                '"$MERIDIAN_BIN" check; exec "$@"',
                "meridian-bind",
                sys.executable,
                "deploy/bind.py",
                path,
                LOCAL,
                "--login",
                "developer",
                "--project",
                PROJECT,
                "--instance",
                "local",
                "--preserve-server",
                "--hours",
                "720",
                "--template",
                LOCAL / "template.json",
            ],
            cwd=CENTER,
            check=True,
        )
        verify(bundle)


if __name__ == "__main__":
    main()
