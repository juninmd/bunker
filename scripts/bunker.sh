#!/usr/bin/env bash

# Bunker Orchestration CLI
# Manages the monorepo apps: extension, desktop, mobile (android alias), 2fac

if [ -z "$1" ]; then
  echo "Usage: $0 {extension|desktop|mobile|2fac} [start|build]"
  exit 1
fi

APP="$1"
CMD="${2:-start}"

case "$APP" in
  extension)
    echo "Managing Extension..."
    cd "$(dirname "$0")/../apps/extension" || exit
    if [ "$CMD" = "start" ]; then
      echo "No specific start command for extension. Did you mean build?"
    elif [ "$CMD" = "build" ]; then
      pnpm run build
    else
      echo "Unknown command for extension: $CMD"
    fi
    ;;
  desktop)
    echo "Managing Desktop App..."
    cd "$(dirname "$0")/../apps/desktop" || exit
    if [ "$CMD" = "start" ]; then
      pnpm start
    elif [ "$CMD" = "build" ]; then
      pnpm run build
    else
      echo "Unknown command for desktop: $CMD"
    fi
    ;;
  mobile|android)
    echo "Managing Mobile App..."
    cd "$(dirname "$0")/../apps/mobile" || { echo "ERROR: apps/mobile not found" >&2; exit 1; }
    if [ "$CMD" = "start" ]; then
      pnpm start
    elif [ "$CMD" = "build" ]; then
      pnpm run build:apk
    else
      echo "Unknown command for mobile: $CMD"
    fi
    ;;
  2fac)
    echo "Managing 2FAC App..."
    cd "$(dirname "$0")/../apps/2fac" || exit
    if [ "$CMD" = "start" ]; then
      pnpm start
    elif [ "$CMD" = "build" ]; then
      pnpm run build
    else
      echo "Unknown command for 2fac: $CMD"
    fi
    ;;
  *)
    echo "Unknown app: $APP"
    echo "Valid apps: extension, desktop, mobile (android is an alias), 2fac"
    exit 1
    ;;
esac
