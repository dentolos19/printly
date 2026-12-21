set dotenv-load
set dotenv-filename := dotenv_file
set dotenv-override

environment := ""
dotenv_file := if environment == "" { ".env" } else { ".env." + environment }

setup: install compose
    just environment={{ quote(environment) }} migrate

install:
    just apps/app/install
    just apps/server/install

start: compose
    just apps/app/start & \
    just apps/server/start & \
    wait
    just environment={{ quote(environment) }} decompose

compose:
    if [ "${CI:-false}" != "true" ]; then docker compose up --detach --wait; fi

decompose:
    if [ "${CI:-false}" != "true" ]; then docker compose down; fi

build:
    just apps/app/build
    just apps/server/build

check:
    just apps/app/check
    just apps/server/check

test:
    just apps/app/test

migrate: compose
    just apps/server/migrate

deploy: install build
    #!/usr/bin/env bash
    set -euo pipefail
    test -f {{ quote("apps/app/" + dotenv_file) }}
    CI=true just --dotenv-path {{ quote("apps/app/" + dotenv_file) }} environment={{ quote(environment) }} migrate
    cd apps/app && bun run deploy --prebuilt --secrets-file {{ quote(dotenv_file) }}
