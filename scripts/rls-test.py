#!/usr/bin/env python3
"""Two-user isolation test for treyy's Supabase schema.

Creates two accounts through the public auth endpoint, gives each a document
and one stored object, then has B (and anon) try to read, update, archive and
delete A's data through the REST API with B's own access token.

Run: python3 scripts/rls-test.py
Needs NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in the env.
Exits non-zero if any isolation check fails.
"""

import json
import os
import sys
import time
import urllib.error
import urllib.request

BASE = os.environ["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/")
KEY = os.environ["NEXT_PUBLIC_SUPABASE_ANON_KEY"]

results = []


def call(method, path, token=None, body=None, headers=None, raw=False, key=None):
    url = BASE + path
    data = None
    hdrs = {"apikey": key or KEY}
    if token:
        hdrs["Authorization"] = f"Bearer {token}"
    if body is not None:
        if raw:
            data = body
        else:
            data = json.dumps(body).encode()
            hdrs["Content-Type"] = "application/json"
    if headers:
        hdrs.update(headers)
    req = urllib.request.Request(url, data=data, headers=hdrs, method=method)
    try:
        with urllib.request.urlopen(req) as resp:
            payload = resp.read()
            return resp.status, (json.loads(payload) if payload else None)
    except urllib.error.HTTPError as err:
        payload = err.read()
        try:
            parsed = json.loads(payload) if payload else None
        except json.JSONDecodeError:
            parsed = payload[:200]
        return err.code, parsed


def check(name, ok, detail=""):
    results.append((name, ok, detail))
    print(f"{'PASS' if ok else 'FAIL'}  {name}{('  — ' + detail) if detail else ''}")


def sign_up(label):
    email = f"treyy.rls.{label}.{int(time.time())}@gmail.com"
    status, body = call(
        "POST",
        "/auth/v1/signup",
        body={"email": email, "password": f"Treyy-Test-{label}-2026!"},
    )
    if status != 200 or not body or "access_token" not in body:
        sys.exit(f"sign-up failed for {label}: {status} {body}")
    return email, body["access_token"], body["user"]["id"]


email_a, token_a, id_a = sign_up("a")
email_b, token_b, id_b = sign_up("b")
print(f"A = {id_a} ({email_a})\nB = {id_b} ({email_b})\n")

# --- A creates data -------------------------------------------------------
status, body = call(
    "POST",
    "/rest/v1/documents",
    token=token_a,
    body={"title": "A private page", "user_id": id_a, "content": "secret"},
    headers={"Prefer": "return=representation"},
)
check("A can insert their own document", status in (200, 201), f"HTTP {status}")
doc_a = (body or [{}])[0].get("id")

status, body = call(
    "POST",
    "/rest/v1/documents",
    token=token_a,
    body={
        "title": "A published page",
        "user_id": id_a,
        "is_published": True,
        "content": "public",
    },
    headers={"Prefer": "return=representation"},
)
check("A can publish a document", status in (200, 201), f"HTTP {status}")
doc_pub = (body or [{}])[0].get("id")

object_path = f"{id_a}/rls-test.txt"
status, _ = call(
    "POST",
    f"/storage/v1/object/documents/{object_path}",
    token=token_a,
    body=b"treyy storage isolation test",
    raw=True,
    headers={"Content-Type": "text/plain", "x-upsert": "true"},
)
check("A can upload into their own storage folder", status in (200, 201), f"HTTP {status}")

# --- B tries to reach A's data -------------------------------------------
status, body = call(
    "GET",
    f"/rest/v1/documents?select=id,title&id=eq.{doc_a}",
    token=token_b,
)
check(
    "B cannot read A's private document",
    status == 200 and body == [],
    f"HTTP {status}, rows={len(body) if isinstance(body, list) else body}",
)

status, body = call(
    "PATCH",
    f"/rest/v1/documents?id=eq.{doc_a}",
    token=token_b,
    body={"title": "hijacked by B"},
    headers={"Prefer": "return=representation"},
)
check(
    "B cannot update A's document",
    status in (200, 204) and body in ([], None),
    f"HTTP {status}, rows={body}",
)

status, body = call(
    "PATCH",
    f"/rest/v1/documents?id=eq.{doc_a}",
    token=token_b,
    body={"is_archived": True},
    headers={"Prefer": "return=representation"},
)
check(
    "B cannot archive A's document",
    status in (200, 204) and body in ([], None),
    f"HTTP {status}, rows={body}",
)

status, body = call(
    "DELETE",
    f"/rest/v1/documents?id=eq.{doc_a}",
    token=token_b,
    headers={"Prefer": "return=representation"},
)
check(
    "B cannot delete A's document",
    status in (200, 204) and body in ([], None),
    f"HTTP {status}, rows={body}",
)

status, body = call(
    "POST",
    "/rest/v1/documents",
    token=token_b,
    body={"title": "planted", "user_id": id_a},
)
check(
    "B cannot insert a document owned by A",
    status >= 400,
    f"HTTP {status}",
)

status, body = call("GET", f"/rest/v1/documents?select=id&id=eq.{doc_pub}", token=token_b)
check(
    "B can read A's published document",
    status == 200 and isinstance(body, list) and len(body) == 1,
    f"HTTP {status}, rows={len(body) if isinstance(body, list) else body}",
)

status, body = call("GET", f"/rest/v1/profiles?select=id&id=eq.{id_a}", token=token_b)
check(
    "B cannot read A's profile row",
    status == 200 and body == [],
    f"HTTP {status}, rows={len(body) if isinstance(body, list) else body}",
)

status, body = call("GET", f"/rest/v1/profiles?select=id&id=eq.{id_b}", token=token_b)
check(
    "B can read their own profile row",
    status == 200 and isinstance(body, list) and len(body) == 1,
    f"HTTP {status}",
)

status, body = call(
    "POST",
    "/storage/v1/object/list/documents",
    token=token_b,
    body={"prefix": f"{id_a}/"},
)
check(
    "B cannot list A's storage folder",
    status == 200 and body == [],
    f"HTTP {status}, entries={len(body) if isinstance(body, list) else body}",
)

status, body = call(
    "POST",
    f"/storage/v1/object/sign/documents/{object_path}",
    token=token_b,
    body={"expiresIn": 60},
)
check("B cannot sign a URL for A's object", status >= 400, f"HTTP {status}")

status, _ = call(
    "DELETE",
    f"/storage/v1/object/documents/{object_path}",
    token=token_b,
)
status_after, body = call(
    "POST",
    "/storage/v1/object/list/documents",
    token=token_a,
    body={"prefix": f"{id_a}/"},
)
still_there = isinstance(body, list) and any(
    entry.get("name", "").endswith("rls-test.txt") for entry in body
)
check(
    "B cannot delete A's stored object",
    still_there,
    f"delete HTTP {status}, object still present: {still_there}",
)

# --- profile role escalation --------------------------------------------
status, body = call(
    "PATCH",
    f"/rest/v1/profiles?id=eq.{id_b}",
    token=token_b,
    body={"role": "admin"},
    headers={"Prefer": "return=representation"},
)
check(
    "B cannot promote themselves to admin",
    status >= 400 or body in ([], None),
    f"HTTP {status}, rows={body}",
)

status, body = call(
    "GET",
    f"/rest/v1/profiles?select=role&id=eq.{id_b}",
    token=token_b,
)
role = body[0].get("role") if isinstance(body, list) and body else None
check("B's role is still member", role == "member", f"role={role!r}")

status, body = call(
    "PATCH",
    f"/rest/v1/profiles?id=eq.{id_b}",
    token=token_b,
    body={"display_name": "B renamed"},
    headers={"Prefer": "return=representation"},
)
check(
    "B can still edit their own display name",
    status in (200, 204) and isinstance(body, list) and len(body) == 1,
    f"HTTP {status}, rows={body}",
)

# --- anon ----------------------------------------------------------------
status, body = call("GET", f"/rest/v1/documents?select=id&id=eq.{doc_a}")
check(
    "anon cannot read A's private document",
    status == 200 and body == [],
    f"HTTP {status}, rows={len(body) if isinstance(body, list) else body}",
)

status, body = call("GET", f"/rest/v1/documents?select=id&id=eq.{doc_pub}")
check(
    "anon can read a published document",
    status == 200 and isinstance(body, list) and len(body) == 1,
    f"HTTP {status}, rows={len(body) if isinstance(body, list) else body}",
)

status, body = call(
    "POST",
    "/rest/v1/documents",
    body={"title": "anon write", "user_id": id_a},
)
check("anon cannot write documents", status >= 400, f"HTTP {status}")

status, body = call("GET", "/rest/v1/profiles?select=id")
check("anon cannot read profiles at all", status >= 400, f"HTTP {status}")

# --- A's data is intact --------------------------------------------------
status, body = call(
    "GET",
    f"/rest/v1/documents?select=title,is_archived&id=eq.{doc_a}",
    token=token_a,
)
row = body[0] if isinstance(body, list) and body else {}
check(
    "A's document is unchanged after all of B's attempts",
    row.get("title") == "A private page" and row.get("is_archived") is False,
    f"title={row.get('title')!r}, archived={row.get('is_archived')}",
)

failed = [name for name, ok, _ in results if not ok]
print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
if failed:
    print("FAILED: " + "; ".join(failed))
sys.exit(1 if failed else 0)
