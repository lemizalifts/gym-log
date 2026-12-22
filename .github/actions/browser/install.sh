#!/usr/bin/env bash
# Installs the test browser for a CI job: the npm packages in $PACKAGES, Chromium and its system packages.
# Measured 22 Dec: the slow part is apt fetching about 22 MB of font packages (6 min in one break-it job, 19 min on
# PR 418), not the browser download (8 s). So apt keeps its .deb files in a folder that action.yml caches, each step
# gets LIMIT seconds (default 300), and a step that is slow or fails runs one more time.
set -u
LIMIT=${LIMIT:-300}; DEBS=${DEBS:-$HOME/.cache/apt-debs}
try() {
  timeout -k 15 "$LIMIT" "$@" && return 0
  echo "::warning::'$*' failed or took over $LIMIT s; trying once more"
  # timeout runs as the runner user and cannot stop apt, which runs as root: stop it here, or the second try waits on
  # its lock. apt keeps what it fetched (partial/) and goes on from there. A stopped apt can leave a package half set up.
  if [ -n "${CI:-}" ]; then
    sudo pkill -x apt-get || true
    for _ in 1 2 3 4 5 6; do pgrep -x apt-get > /dev/null || break; sleep 5; done
    sudo pkill -9 -x apt-get || true
    sudo dpkg --configure -a || true
  fi
  timeout -k 15 "$LIMIT" "$@"
}
if [ -n "${CI:-}" ]; then
  mkdir -p "$DEBS"
  printf 'Dir::Cache::archives "%s";\nAPT::Keep-Downloaded-Packages "true";\nBinary::apt::APT::Keep-Downloaded-Packages "true";\nDPkg::Lock::Timeout "120";\n' "$DEBS" | sudo tee /etc/apt/apt.conf.d/99-keep-debs > /dev/null
fi
# shellcheck disable=SC2086
try npm install --no-save --no-package-lock $PACKAGES || exit 1
try npx playwright install --with-deps chromium || exit 1
# the cache step reads the folder as the runner user; apt wrote it as root
if [ -n "${CI:-}" ]; then sudo rm -rf "$DEBS/partial" "$DEBS/lock" || true; sudo chmod -R a+rX "$DEBS" || true; fi
