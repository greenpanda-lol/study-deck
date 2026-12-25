#!/bin/sh
set -e

# /data is a mount (named volume or bind mount): its ownership comes from
# whatever created it, not from this image, so `chown` at build time doesn't
# help. Fix it up at every start instead, then drop from root to the
# unprivileged "node" user to run the app.
#
# A bind mount to a host folder, or a volume on a filesystem such as NFS/CIFS,
# may not allow chown at all even for root in the container. In that case,
# don't crash-loop on a bare "Operation not permitted": check whether "node"
# can already use the directory, and if not, fail once with instructions.
chown -R node:node "$DATA_DIR" 2>/dev/null || true

if ! su-exec node sh -c "test -w '$DATA_DIR'"; then
  cat >&2 <<EOF

$DATA_DIR is not writable by uid 1000 (the "node" user this image runs as),
and its ownership could not be changed automatically. This usually means
$DATA_DIR is a bind mount to a host folder owned by someone else. Fix it on
the host, either by matching the folder to this image's user:

  chown -R 1000:1000 <the host folder you mounted to $DATA_DIR>

or by making the container run as whatever user already owns that folder,
via "user: \"<uid>:<gid>\"" in compose.yaml.
EOF
  exit 1
fi

exec su-exec node "$@"
