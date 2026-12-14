#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
export DOCUMENT_STORAGE_ROOT="${DOCUMENT_STORAGE_ROOT:-$PWD/storage/documents}"

if [[ ${1:-} == "--create-account" ]]; then
    read -r -p "New username (lowercase): " MEDIASSIST_BOOTSTRAP_USERNAME
    read -r -p "Role (EDITOR or REVIEWER): " MEDIASSIST_BOOTSTRAP_ROLE
    read -r -s -p "New password (12+ characters): " MEDIASSIST_BOOTSTRAP_PASSWORD
    printf '\n'
    read -r -s -p "Repeat password: " confirm
    printf '\n'
    if [[ -z "$MEDIASSIST_BOOTSTRAP_USERNAME" || ! "$MEDIASSIST_BOOTSTRAP_ROLE" =~ ^(EDITOR|REVIEWER)$ ||
          -z "$MEDIASSIST_BOOTSTRAP_PASSWORD" || "$MEDIASSIST_BOOTSTRAP_PASSWORD" != "$confirm" ]]; then
        echo "Check the username, role and matching passwords." >&2
        exit 1
    fi
    export MEDIASSIST_BOOTSTRAP_USERNAME MEDIASSIST_BOOTSTRAP_PASSWORD MEDIASSIST_BOOTSTRAP_ROLE
elif [[ $# -ne 0 ]]; then
    echo "Usage: bash scripts/start-backend.sh [--create-account]" >&2
    exit 1
fi

cd backend
exec mvn spring-boot:run
