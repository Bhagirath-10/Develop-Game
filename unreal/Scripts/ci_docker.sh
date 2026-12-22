#!/usr/bin/env bash
# Runs one command inside Epic's Unreal Engine container image (docs/design/17-unreal-engine.md, "CI").
#
#   UE_IMAGE=ghcr.io/epicgames/unreal-engine:dev-slim-5.5.4 WORK=/mnt/ue unreal/Scripts/ci_docker.sh "<command>"
#
# The work folder is mounted at /work (project in /work/project, bundle in /work/bundle, results in /work/out).
# The image runs as its own user (ue4); the folder is opened to everyone so both sides can read and write.
# HOME is /work/home and the local derived-data cache /work/ddc, so CI can cache them between runs.
# Android: ANDROID_SDK_DIR and JAVA_DIR (host folders) are mounted at /android-sdk and /java.
set -euo pipefail
: "${UE_IMAGE:?set UE_IMAGE to the engine image}"
WORK="${WORK:?set WORK to the work folder}"
mkdir -p "$WORK/home" "$WORK/out" "$WORK/ddc"
chmod -R a+rwX "$WORK" 2>/dev/null || sudo chmod -R a+rwX "$WORK" 2>/dev/null || true

extra=()
if [ -n "${ANDROID_SDK_DIR:-}" ]; then
  extra+=(-v "$ANDROID_SDK_DIR:/android-sdk" -e ANDROID_HOME=/android-sdk -e ANDROID_SDK_ROOT=/android-sdk)
  extra+=(-e NDKROOT="/android-sdk/ndk/${ANDROID_NDK_VERSION:-25.1.8937393}" -e NDK_ROOT="/android-sdk/ndk/${ANDROID_NDK_VERSION:-25.1.8937393}")
fi
if [ -n "${JAVA_DIR:-}" ]; then
  extra+=(-v "$JAVA_DIR:/java:ro" -e JAVA_HOME=/java)
fi

# On GitHub's machines the output is public, and the engine's tools quote the engine's source in it: only what
# public_log.py knows to be ours passes. On your own computer you see everything.
show() { if [ "${GITHUB_ACTIONS:-}" = true ]; then python3 "$(dirname "${BASH_SOURCE[0]}")/public_log.py"; else cat; fi; }

status=0      # of the command in the container (pipefail)
docker run --rm --init \
  -v "$WORK:/work" -w /work \
  -e HOME=/work/home \
  -e UE-LocalDataCachePath=/work/ddc \
  -e uebp_LogFolder=/work/out/uatlogs \
  "${extra[@]}" \
  "$UE_IMAGE" bash -c "$*" 2>&1 | show || status=$?
chmod -R a+rwX "$WORK/out" 2>/dev/null || true
exit $status
