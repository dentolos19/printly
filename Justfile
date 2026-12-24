set dotenv-load
set dotenv-filename := dotenv_file
set dotenv-override

environment := ""
dotenv_file := if environment == "" { ".env" } else { ".env." + environment }
stage := if environment == "" { "production" } else { environment }

setup: install compose

install:
    bun install --frozen-lockfile
    just apps/app/install
    just apps/server/install

start: compose
    bun x alchemy dev
    just environment={{ quote(environment) }} decompose

compose:
    if [ "${CI:-false}" != "true" ]; then docker compose up --detach --wait; fi

decompose:
    if [ "${CI:-false}" != "true" ]; then docker compose down; fi

build:
    just apps/app/build
    just apps/server/build

check:
    bun lint --fix alchemy.run.ts && bun fmt alchemy.run.ts package.json tsconfig.json && bun check --no-script
    just apps/app/check
    just apps/server/check
    just apps/edge/check

test: compose
    just apps/app/test
    just apps/server/test

secure:
    #!/usr/bin/env bash
    set -uo pipefail
    status=0
    docker run --rm \
        --volume "$(git rev-parse --path-format=absolute --git-common-dir):/repo/.git:ro" \
        --volume "$PWD/.gitleaksignore:/repo/.gitleaksignore:ro" \
        --volume "$PWD/.gitleaks.toml:/repo/.gitleaks.toml:ro" \
        ghcr.io/gitleaks/gitleaks:v8.30.1 git /repo --log-opts "--full-history $(git rev-parse HEAD)" \
        --config /repo/.gitleaks.toml --gitleaks-ignore-path /repo --no-banner --redact --verbose || status=1
    bun audit --prod --audit-level=high || status=1
    dotnet list apps/server/src/PrintlyServer package --vulnerable --include-transitive | tee /dev/stderr \
        | grep -qE "\b(High|Critical)\b" && status=1
    uvx zizmor@1.33.1 --min-severity high .github || status=1
    uvx semgrep@1.189.0 scan --metrics off --error --quiet \
        --config p/typescript --config p/csharp --config p/security-audit --config p/owasp-top-ten \
        --exclude .github || status=1
    exit "$status"

plan *args:
    bun x alchemy plan --stage {{ quote(stage) }} {{ args }}

drift *args: install
    bun x alchemy drift --stage {{ quote(stage) }} --no-input {{ args }}

deploy *args: install
    bun x alchemy deploy --stage {{ quote(stage) }} {{ args }}

destroy *args:
    #!/usr/bin/env bash
    set -euo pipefail
    if [ -z {{ quote(environment) }} ]; then
        echo "Name the environment to destroy, such as: just environment=production destroy" >&2
        exit 1
    fi
    bun x alchemy destroy --stage {{ quote(stage) }} {{ args }}
