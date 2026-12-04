#!/bin/sh
cd "$(dirname "$0")" || exit 1
# the host PIN for the slides' score panel (kept out of the code)
[ -f .host-pin ] && HOST_PIN=$(cat .host-pin) && export HOST_PIN
exec node server.mjs
