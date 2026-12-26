# Variables
GIT := git
PNPM := pnpm
CARGO := cargo
DOCKER := docker
CD := cd

FRONTEND_PATH := ./frontend
FRONTEND_APP := @ooiai/stackloom-web
BACKEND_PATH := ./backend
BASE_MIGRATE_PATH := ./backend/migrations/basemigrate
WEB_MIGRATE_PATH := ./backend/migrations/webmigrate

MIGRATE_TARGET ?= web
WEB_PORT := 8606
H5_PORT := 8607
SERVER_PORT := 6620

IMAGE_TAG ?= latest
IMAGE_PREFIX ?= stackloom
WEB_IMAGE ?= $(IMAGE_PREFIX)-web:$(IMAGE_TAG)
H5_IMAGE ?= $(IMAGE_PREFIX)-h5:$(IMAGE_TAG)
BACKEND_IMAGE ?= $(IMAGE_PREFIX)-backend:$(IMAGE_TAG)
NEOCRATES_PATH ?= ../neocrates

WEB_COMPOSE := ./frontend/apps/web/compose.yml
H5_COMPOSE := ./frontend/apps/h5/compose.yml
BACKEND_COMPOSE := ./backend/compose.yml
STACKLOOM_MERIDIAN_DIR ?= /opt/stackloom/meridian

ifeq ($(MIGRATE_TARGET),base)
MIGRATE_PATH := $(BASE_MIGRATE_PATH)
else ifeq ($(MIGRATE_TARGET),web)
MIGRATE_PATH := $(WEB_MIGRATE_PATH)
else
$(error Invalid MIGRATE_TARGET '$(MIGRATE_TARGET)'. Use MIGRATE_TARGET=base or MIGRATE_TARGET=web)
endif

MIGRATE_SOURCE := .$(subst ./backend,,$(MIGRATE_PATH))

define kill_process_on_port
	@pids="$$(lsof -tiTCP:$(1) -sTCP:LISTEN 2>/dev/null)"; \
	if [ -n "$$pids" ]; then \
		echo "===> Killing process(es) listening on port $(1): $$pids"; \
		kill -9 $$pids; \
	fi
endef

.PHONY: help git-run git-commit clean add install web h5 server kill restart check meridian-bind \
	nbm be-module new-backend-module new_backend_module \
	migrate-check migrate-add migrate-run migrate-revert migrate-info \
	docker-build docker-build-web docker-build-h5 docker-build-backend \
	docker-up docker-up-web docker-up-h5 docker-up-backend \
	docker-down docker-down-web docker-down-h5 docker-down-backend \
	publish-cli

help:
	@echo "Available commands:"
	@echo ""
	@echo "  help                                   Show this help message"
	@echo "  git-run m='msg'                        Git add/commit/push when there are changes"
	@echo "  git-commit m='msg'                     Git add/commit when there are changes"
	@echo "  clean                                  Remove frontend build artifacts and cargo cache"
	@echo "  add <package>                          Add a frontend dependency with pnpm"
	@echo "  install                                Install frontend dependencies"
	@echo "  web                                    Start Web development server on port 8606"
	@echo "  h5                                     Start H5 development server on port 8607"
	@echo "  server                                 Start backend server"
	@echo "  meridian-bind                          Import local backend/config.yml into Meridian once"
	@echo "  kill                                   Stop process listening on backend port $(SERVER_PORT)"
	@echo "  restart                                Restart backend server in the foreground"
	@echo "  check                                  Run cargo check in backend"
	@echo "  docker-build                           Build Web, H5, and Backend images"
	@echo "  docker-build-web                       Build $(WEB_IMAGE)"
	@echo "  docker-build-h5                        Build $(H5_IMAGE)"
	@echo "  docker-build-backend                   Build $(BACKEND_IMAGE)"
	@echo "  docker-up                              Start Backend (Meridian), Web, and H5 from images"
	@echo "  docker-up-backend                      Enroll or reuse the identity in STACKLOOM_MERIDIAN_DIR"
	@echo "  docker-down                            Stop Backend, Web, and H5 Compose projects"
	@echo "  nbm p=base table=users [entity=user] [Entity=User] [migration=basemigrate] [api_http=true|false]"
	@echo "                                         Generate backend module scaffold via backend/scripts/new_backend_module.sh"
	@echo "  be-module / new-backend-module / new_backend_module Compatible aliases of nbm"
	@echo ""
	@echo "SQLx migration commands:"
	@echo "  migrate-add MIGRATE_TARGET=base|web name=create_users"
	@echo "  migrate-run MIGRATE_TARGET=base|web"
	@echo "  migrate-revert MIGRATE_TARGET=base|web"
	@echo "  migrate-info MIGRATE_TARGET=base|web"
	@echo ""
	@echo "Defaults:"
	@echo "  MIGRATE_TARGET=$(MIGRATE_TARGET)"

# Function to check if there are changes to commit
define git_push_if_needed
	@if [ -n "$$($(GIT) status --porcelain)" ]; then \
		$(GIT) add .; \
		$(GIT) commit -m "$(m)"; \
		$(GIT) push; \
	else \
		echo "No changes to commit"; \
	fi
endef

define git_commit_if_needed
	@if [ -n "$$($(GIT) status --porcelain)" ]; then \
		$(GIT) add .; \
		$(GIT) commit -m "$(m)"; \
	else \
		echo "No changes to commit"; \
	fi
endef

# Git run add commit push
git-run:
	$(call git_push_if_needed)

# Git run add commit
git-commit:
	$(call git_commit_if_needed)

# Clean projects
# Usage: make clean
clean:
	@echo "Cleaning projects..."
	$(CD) $(FRONTEND_PATH) && rm -rf node_modules .turbo .next apps/*/node_modules apps/*/dist apps/*/.next apps/*/.turbo packages/*/node_modules packages/*/.turbo
	$(CD) $(BACKEND_PATH) && $(CARGO) clean

# Add dependencies
# Usage: make add bcryptjs
add:
	@echo "Adding package $(filter-out $@,$(MAKECMDGOALS))..."
	$(PNPM) --dir $(FRONTEND_PATH) --filter $(FRONTEND_APP) add $(filter-out $@,$(MAKECMDGOALS))

%:
	@:

# Install dependencies
# Usage: make install
install:
	@echo "Installing dependencies..."
	$(CD) $(FRONTEND_PATH) && $(PNPM) install

# Web frontend start dev server
# Usage: make web
web:
	$(call kill_process_on_port,$(WEB_PORT))
	@echo "===> Web frontend start dev server on port $(WEB_PORT)."
	$(CD) $(FRONTEND_PATH) && $(PNPM) dev:web -- --port $(WEB_PORT) --strictPort

# H5 frontend start dev server
# Usage: make h5
h5:
	$(call kill_process_on_port,$(H5_PORT))
	@echo "===> H5 frontend start dev server on port $(H5_PORT)."
	$(CD) $(FRONTEND_PATH) && $(PNPM) dev:h5 -- --port $(H5_PORT) --strictPort

# Local development only. Never pass the center's admin environment to monolith.
meridian-bind:
	cd backend && $(CARGO) build --locked -p monolith
	cd backend && python3 scripts/meridian_bind.py

# Backend run server
# Usage: make server
server:
	$(call kill_process_on_port,$(SERVER_PORT))
	@echo "Starting backend run server in $(BACKEND_PATH)..."
	$(CD) $(BACKEND_PATH) && $(CARGO) run

# Usage: make kill
kill:
	$(call kill_process_on_port,$(SERVER_PORT))

# Stop the backend, then start it in the foreground.
# Usage: make restart
restart:
	@$(MAKE) kill
	@$(MAKE) server

# Backend server check
# Usage: make check
check:
	@echo "Checking backend run server in $(BACKEND_PATH)..."
	$(CD) $(BACKEND_PATH) && $(CARGO) check

# Docker images are built only through Makefile; Compose files are image-only.
docker-build: docker-build-web docker-build-h5 docker-build-backend

docker-build-web:
	$(DOCKER) build --file frontend/apps/web/Dockerfile --tag $(WEB_IMAGE) .

docker-build-h5:
	$(DOCKER) build --file frontend/apps/h5/Dockerfile --tag $(H5_IMAGE) .

docker-build-backend:
	$(DOCKER) build --build-context neocrates=$(NEOCRATES_PATH) --file backend/Dockerfile --tag $(BACKEND_IMAGE) .

docker-up: docker-up-backend docker-up-web docker-up-h5

docker-up-web:
	STACKLOOM_WEB_IMAGE=$(WEB_IMAGE) $(DOCKER) compose -f $(WEB_COMPOSE) up -d

docker-up-h5:
	STACKLOOM_H5_IMAGE=$(H5_IMAGE) $(DOCKER) compose -f $(H5_COMPOSE) up -d

docker-up-backend:
	@set -- -f $(BACKEND_COMPOSE); \
	case "$(STACKLOOM_MERIDIAN_DIR)" in /*) ;; *) echo "STACKLOOM_MERIDIAN_DIR must be absolute" >&2; exit 1 ;; esac; \
	if [ -f "$(STACKLOOM_MERIDIAN_DIR)/meridian.secret" ]; then \
		set -- "$$@" -f ./backend/compose.enroll.yml; \
	fi; \
	STACKLOOM_MERIDIAN_DIR="$(STACKLOOM_MERIDIAN_DIR)" STACKLOOM_BACKEND_IMAGE=$(BACKEND_IMAGE) \
		$(DOCKER) compose "$$@" up -d --wait --wait-timeout 150

docker-down: docker-down-h5 docker-down-web docker-down-backend

docker-down-web:
	STACKLOOM_WEB_IMAGE=$(WEB_IMAGE) $(DOCKER) compose -f $(WEB_COMPOSE) down

docker-down-h5:
	STACKLOOM_H5_IMAGE=$(H5_IMAGE) $(DOCKER) compose -f $(H5_COMPOSE) down

docker-down-backend:
	STACKLOOM_BACKEND_IMAGE=$(BACKEND_IMAGE) $(DOCKER) compose -f $(BACKEND_COMPOSE) down

# Backend module scaffold generator
# Usage: make nbm p=base table=users [entity=user] [Entity=User] [migration=basemigrate] [api_http=true|false]
nbm be-module new-backend-module new_backend_module:
	@if [ -z "$(p)" ] || [ -z "$(table)" ]; then \
		echo "Usage: make nbm p=base table=users [entity=user] [Entity=User] [migration=basemigrate|webmigrate] [api_http=true|false]"; \
		exit 1; \
	fi
	@set -- p=$(p) table=$(table); \
	api_http_value="$(API_HTTP)"; \
	if [ -z "$$api_http_value" ]; then api_http_value="$(api_http)"; fi; \
	if [ -n "$(entity)" ]; then set -- "$$@" entity=$(entity); fi; \
	if [ -n "$(Entity)" ]; then set -- "$$@" Entity=$(Entity); fi; \
	if [ -n "$(migration)" ]; then set -- "$$@" migration=$(migration); fi; \
	if [ -n "$$api_http_value" ]; then set -- "$$@" api-http=$$api_http_value; fi; \
	printf 'Running backend scaffold: sh backend/scripts/new_backend_module.sh'; \
	for arg in "$$@"; do printf ' %s' "$$arg"; done; \
	printf '\n'; \
	sh backend/scripts/new_backend_module.sh "$$@"

# SQLx migration helpers
migrate-check:
	@command -v sqlx >/dev/null 2>&1 || { echo "sqlx-cli is not installed"; exit 1; }

# Usage: make migrate-add MIGRATE_TARGET=base|web name=create_users
migrate-add: migrate-check
	@if [ -z "$(name)" ]; then \
		echo "Usage: make migrate-add MIGRATE_TARGET=base|web name=create_users"; \
		exit 1; \
	fi
	@echo "Creating migration '$(name)' for $(MIGRATE_TARGET) in $(MIGRATE_PATH)..."
	$(CD) $(BACKEND_PATH) && sqlx migrate add "$(name)" --source "$(MIGRATE_SOURCE)"

# Usage: make migrate-run MIGRATE_TARGET=base|web
migrate-run: migrate-check
	@echo "Running migrations for $(MIGRATE_TARGET) from $(MIGRATE_PATH)..."
	$(CD) $(BACKEND_PATH) && sqlx migrate run --ignore-missing --source "$(MIGRATE_SOURCE)"

# Usage: make migrate-revert MIGRATE_TARGET=base|web
migrate-revert: migrate-check
	@echo "Reverting last migration for $(MIGRATE_TARGET) from $(MIGRATE_PATH)..."
	$(CD) $(BACKEND_PATH) && sqlx migrate revert --ignore-missing --source "$(MIGRATE_SOURCE)"

# Usage: make migrate-info MIGRATE_TARGET=base|web
migrate-info: migrate-check
	@echo "Showing migration info for $(MIGRATE_TARGET) from $(MIGRATE_PATH)..."
	$(CD) $(BACKEND_PATH) && sqlx migrate info --source "$(MIGRATE_SOURCE)"

# Publish the stackloom CLI to npm
# Usage: make publish-cli
publish-cli:
	@echo "Publishing stackloom CLI to npm..."
	npm publish --access public
