"""Local-only Spring session for synthetic evaluation runs. Never write secrets to result files."""

import atexit
import getpass
import json
import os
import re
from functools import lru_cache
from http.cookiejar import CookieJar
from urllib.error import URLError
from urllib.parse import urlencode
from urllib.request import HTTPCookieProcessor, HTTPRedirectHandler, ProxyHandler, Request, build_opener


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


class WorkspaceSession:
    def __init__(self, base_url):
        if not re.fullmatch(r"http://(?:localhost|127\.0\.0\.1):[0-9]{1,5}", base_url):
            raise ValueError("Evaluation login requires a loopback Spring Boot URL with a port")
        self.base_url = base_url
        self.cookies = CookieJar()
        self.client = build_opener(ProxyHandler({}), NoRedirect(), HTTPCookieProcessor(self.cookies))
        self.token = self._session()["csrfToken"]
        username = os.environ.get("MEDIASSIST_EVAL_USERNAME") or input("Evaluation username: ")
        password = os.environ.get("MEDIASSIST_EVAL_PASSWORD") or getpass.getpass("Evaluation password: ")
        body = urlencode({"username": username, "password": password}).encode()
        with self.open(Request(base_url + "/api/v1/auth/login", data=body), timeout=10):
            pass
        identity = self._session()
        self.username = identity["username"]
        self.token = identity["csrfToken"]
        if not self.username:
            raise RuntimeError("Evaluation login failed")
        atexit.register(self.logout)

    def _session(self):
        with self.client.open(self.base_url + "/api/v1/auth/session", timeout=10) as response:
            return json.load(response)

    def open(self, request, timeout=180):
        if not request.full_url.startswith(self.base_url + "/"):
            raise ValueError("Refusing to send credentials to a different origin")
        if request.get_method() != "GET":
            request.add_unredirected_header("X-CSRF-TOKEN", self.token)
        return self.client.open(request, timeout=timeout)

    def logout(self):
        try:
            with self.open(Request(self.base_url + "/api/v1/auth/logout", data=b""), timeout=5):
                pass
        except (URLError, TimeoutError):
            print("Could not confirm evaluation sign-out. The session will time out.")


@lru_cache(maxsize=1)
def workspace(base_url):
    return WorkspaceSession(base_url)
