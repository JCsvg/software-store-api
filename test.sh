#!/bin/bash
set -eu
export DB_PORT=33307 DB_NAME=loja DB_HOST=127.0.0.1 DB_USER=loja
export COMPOSE_PROJECT_NAME="storetests$$"
trap 'docker compose down -v' EXIT
docker compose up -d --wait
python -m pytest -q
