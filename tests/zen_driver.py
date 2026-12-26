"""A very small driver for Zen, using the Marionette remote control that is built into Firefox.

It starts Zen with a new, empty profile in a temporary folder, so your own profile is never touched.
"""
import json
import os
import shutil
import socket
import subprocess
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PREFS = {
    "toolkit.legacyUserProfileCustomizations.stylesheets": True,
    "zen.welcome-screen.seen": True,
    "browser.shell.checkDefaultBrowser": False,
    "datareporting.policy.dataSubmissionEnabled": False,
    "app.update.auto": False,
    "ui.systemUsesDarkTheme": 1,
    "webgl.force-enabled": True,
    "ui.popup.disable_autohide": True,
}


class Zen:
    def __init__(self, binary, port=2830, prefs=None, style=None):
        self.profile = Path(tempfile.mkdtemp(prefix="spatium-test-"))
        shutil.copytree(ROOT / "chrome", self.profile / "chrome")
        if style:
            config = self.profile / "chrome/spatium/config.js"
            text = config.read_text(encoding="utf-8")
            assert 'style: "dots"' in text
            config.write_text(text.replace('style: "dots"', f'style: "{style}"'), encoding="utf-8")
        values = {**PREFS, "marionette.port": port, **(prefs or {})}
        (self.profile / "user.js").write_text("".join(f"user_pref({json.dumps(k)}, {json.dumps(v)});\n" for k, v in values.items()))
        env = {**os.environ, "MOZ_REMOTE_ALLOW_SYSTEM_ACCESS": "1"}
        self.process = subprocess.Popen([binary, "--profile", str(self.profile), "--marionette", "--no-remote"], env=env,
                                        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.id = 0
        for _ in range(80):
            try:
                self.socket = socket.create_connection(("127.0.0.1", port), timeout=60)
                break
            except OSError:
                time.sleep(0.25)
        else:
            raise SystemExit("Zen did not start")
        self._read()
        self.call("WebDriver:NewSession", {})
        self.call("WebDriver:SetTimeouts", {"script": 50000, "pageLoad": 30000})

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.process.terminate()
        self.process.wait(20)
        shutil.rmtree(self.profile, ignore_errors=True)

    def _read(self):
        size = b""
        while (byte := self.socket.recv(1)) != b":":
            size += byte
        data = b""
        while len(data) < int(size):
            data += self.socket.recv(int(size) - len(data))
        return json.loads(data)

    def call(self, command, params):
        self.id += 1
        data = json.dumps([0, self.id, command, params]).encode()
        self.socket.sendall(str(len(data)).encode() + b":" + data)
        _, _, error, result = self._read()
        if error:
            raise RuntimeError(error["message"])
        return result

    def run(self, code, *args, browser=False):
        """Runs JavaScript in the page, or in Zen's own window with browser=True. "args" holds the arguments."""
        self.call("Marionette:SetContext", {"value": "chrome" if browser else "content"})
        script = ("const done = arguments[arguments.length - 1], args = [...arguments];"
                  "const sleep = (ms) => new Promise((r) => setTimeout(r, ms));"
                  "(async () => {" + code + "})().then(done, (e) => done('ERROR ' + e));")
        value = self.call("WebDriver:ExecuteAsyncScript", {"script": script, "args": list(args), "sandbox": "system" if browser else None})["value"]
        if isinstance(value, str) and value.startswith("ERROR "):
            raise RuntimeError(value)
        return value

    def open(self, url):
        self.call("Marionette:SetContext", {"value": "content"})
        self.call("WebDriver:Navigate", {"url": url})
