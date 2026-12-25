#!/bin/sh
set -e

# The /data mount is a Docker volume: its ownership comes from whatever
# previously wrote to it (or defaults to root), not from this image, so
# `chown` at build time doesn't help. Fix it up at every start instead,
# then drop from root down to the unprivileged "node" user to run the app.
chown -R node:node "$DATA_DIR"
exec su-exec node "$@"
