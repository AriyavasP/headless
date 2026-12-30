#!/usr/bin/env python3
"""Trigger the Jenkins rea-staging job, wait for it, and print useful log lines.

Usage:
  python3 -I scripts/jenkins-staging.py BRANCH=<branch> CHECK_ONLY=true|false [DEPLOY_PLUGIN=true|false] [RUN_TESTS=true|false] [ALLOW_OLDER=true|false]

BRANCH and CHECK_ONLY are required. BRANCH must not be empty. Boolean values
must be exactly true or false. Unknown parameter names and arguments without
"=" are rejected before any network access.

Defaults: DEPLOY_PLUGIN=true, RUN_TESTS=true, ALLOW_OLDER=false. All five
parameters are always sent to the job.

Environment:
  JENKINS_URL: Jenkins base URL (default http://localhost:8085)
  JENKINS_PASSWORD_FILE: admin password file
      (default ~/.rea-ci/jenkins_admin_password)

The password is read from JENKINS_PASSWORD_FILE and is never printed. If the
file is missing or Jenkins is unreachable, one clear line is printed and the
exit status is 1.

Exit status: 0 only when the build result is SUCCESS. Invalid arguments exit 2.
"""
import base64
import http.cookiejar
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

USAGE = (
    "Usage: python3 -I scripts/jenkins-staging.py BRANCH=<branch> "
    "CHECK_ONLY=true|false [DEPLOY_PLUGIN=true|false] "
    "[RUN_TESTS=true|false] [ALLOW_OLDER=true|false]"
)
ALLOWED = {"BRANCH", "CHECK_ONLY", "DEPLOY_PLUGIN", "RUN_TESTS", "ALLOW_OLDER"}
BOOL_NAMES = {"CHECK_ONLY", "DEPLOY_PLUGIN", "RUN_TESTS", "ALLOW_OLDER"}
DEFAULTS = {"DEPLOY_PLUGIN": "true", "RUN_TESTS": "true", "ALLOW_OLDER": "false"}


def print_usage(stream=sys.stdout):
    print(USAGE, file=stream)


def parse_args(argv):
    if any(a in ("-h", "--help") for a in argv):
        print_usage()
        raise SystemExit(0)

    parsed = {}
    for arg in argv:
        if "=" not in arg:
            print(f"Invalid argument (missing '='): {arg}", file=sys.stderr)
            print_usage(sys.stderr)
            raise SystemExit(2)
        name, value = arg.split("=", 1)
        if name not in ALLOWED:
            print(f"Unknown parameter: {name}", file=sys.stderr)
            print_usage(sys.stderr)
            raise SystemExit(2)
        if name in BOOL_NAMES and value not in ("true", "false"):
            print(
                f"Invalid value for {name}: {value!r} (expected true or false)",
                file=sys.stderr,
            )
            print_usage(sys.stderr)
            raise SystemExit(2)
        parsed[name] = value

    if parsed.get("BRANCH", "") == "":
        if "BRANCH" not in parsed:
            print("Missing required parameter: BRANCH", file=sys.stderr)
        else:
            print("Invalid value for BRANCH: must not be empty", file=sys.stderr)
        print_usage(sys.stderr)
        raise SystemExit(2)

    if "CHECK_ONLY" not in parsed:
        print("Missing required parameter: CHECK_ONLY", file=sys.stderr)
        print_usage(sys.stderr)
        raise SystemExit(2)

    return {
        "BRANCH": parsed["BRANCH"],
        "CHECK_ONLY": parsed["CHECK_ONLY"],
        "DEPLOY_PLUGIN": parsed.get("DEPLOY_PLUGIN", DEFAULTS["DEPLOY_PLUGIN"]),
        "RUN_TESTS": parsed.get("RUN_TESTS", DEFAULTS["RUN_TESTS"]),
        "ALLOW_OLDER": parsed.get("ALLOW_OLDER", DEFAULTS["ALLOW_OLDER"]),
    }


def read_password():
    path = os.path.expanduser(
        os.environ.get("JENKINS_PASSWORD_FILE", "~/.rea-ci/jenkins_admin_password")
    )
    try:
        with open(path, "r", encoding="utf-8") as f:
            password = f.read().strip()
    except OSError:
        raise RuntimeError(f"Jenkins password file not found or unreadable: {path}")
    if not password:
        raise RuntimeError(f"Jenkins password file is empty: {path}")
    return password


def main():
    params = parse_args(sys.argv[1:])
    try:
        password = read_password()
        base = os.environ.get("JENKINS_URL", "http://localhost:8085").rstrip("/")
        opener = urllib.request.build_opener(
            urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar())
        )
        auth = "Basic " + base64.b64encode(
            f"admin:{password}".encode()
        ).decode()

        def call(path, data=None, headers=None):
            url = path if path.startswith("http") else base + path
            req = urllib.request.Request(
                url,
                data=data,
                headers={"Authorization": auth, **(headers or {})},
            )
            return opener.open(req, timeout=120)

        crumb = json.load(call("/crumbIssuer/api/json"))
        headers = {crumb["crumbRequestField"]: crumb["crumb"]}
        payload = urllib.parse.urlencode(params).encode()
        response = call("/job/rea-staging/buildWithParameters", payload, headers)
        queue_url = response.headers["Location"]

        num = None
        item = {}
        for _ in range(120):
            item = json.load(call(queue_url.rstrip("/") + "/api/json"))
            if item.get("executable"):
                num = item["executable"]["number"]
                break
            time.sleep(5)

        if num is None:
            print("Build did not start: " + str(item.get("why", "unknown reason")))
            return 1

        print(f"build {num}", flush=True)

        while True:
            build = json.load(
                call(f"/job/rea-staging/{num}/api/json?tree=building,result,duration")
            )
            if not build.get("building") and build.get("result"):
                break
            time.sleep(15)

        log = call(f"/job/rea-staging/{num}/consoleText").read().decode(
            errors="replace"
        )
        clean = [
            re.sub(r"\x1b\[[0-9;]*[A-Za-z]", "", line)
            for line in log.splitlines()
        ]

        print(
            "result",
            build["result"],
            "after",
            build.get("duration", 0) // 1000,
            "s",
        )

        keep = re.compile(
            r"deploy-dev-app|app-package\]|dev-stack|branch=|Test Files|Tests +\d|"
            r"^.{0,30}ok +headless|FAIL|ERROR|error:|sshagent|Identity added|"
            r"Finished:|rea-web:|rea-backend:|ancestor"
        )
        for line in [line for line in clean if keep.search(line)][:60]:
            print(line[:170])

        if build["result"] != "SUCCESS":
            print("----- tail")
            print("\n".join(line[:200] for line in clean[-40:]))
            return 1
        return 0
    except (
        OSError,
        urllib.error.URLError,
        TimeoutError,
        ValueError,
        KeyError,
        RuntimeError,
    ) as exc:
        print(f"ERROR: {exc}")
        return 1


if __name__ == "__main__":
    sys.exit(main())
