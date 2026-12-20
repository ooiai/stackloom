"""One-time StackLoom import into a sibling Meridian local development center."""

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
CENTER = BACKEND.parents[1] / "meridian"
LOCAL = BACKEND / ".meridian"


def verify(bundle):
    profile = json.loads((LOCAL / "local-1.json").read_text())
    client = profile["client"]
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
        snapshot["scope"] == client["scope"]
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
        for port in (6621, 6622):
            http = HTTPConnection("127.0.0.1", port, timeout=4)
            try:
                http.request("GET", "/ready")
                if http.getresponse().status != 200:
                    raise SystemExit(f"Meridian not ready on port {port}")
            finally:
                http.close()
        subprocess.run(
            [
                "sh",
                "-ec",
                '. .lab/env; test "$MERIDIAN_DEPLOYMENT" = local-test; exec "$@"',
                "meridian-bind",
                sys.executable,
                "deploy/bind.py",
                path,
                LOCAL,
                "--login",
                "developer",
                "--project",
                "stackloom",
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
