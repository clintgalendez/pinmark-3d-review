# One-command workflows. `up`, `down` and `reset-db` need only Docker; the others also need
# Node 24+ and the .NET 11 SDK.
.DEFAULT_GOAL := help
-include .env
export

BACKEND := backend
# `make dev` runs the API on the host, so it needs the same database settings Compose uses.
DEV_CONNECTION = Host=localhost;Port=$(or $(DB_PORT),5432);Database=$(or $(POSTGRES_DB),pinmark);Username=$(or $(POSTGRES_USER),pinmark);Password=$(or $(POSTGRES_PASSWORD),pinmark)

.PHONY: help up down logs reset-db install dev test test-backend test-frontend e2e lint format

help: ## Show this help
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-14s %s\n", $$1, $$2}'

up: ## Build and start the app and database at http://localhost:8080 (with sample data)
	docker compose up --build --detach --wait
	@echo "Pinmark is running at http://localhost:$${APP_PORT:-8080}"

down: ## Stop the containers (keeps the database volume)
	docker compose down

logs: ## Follow the app's logs
	docker compose logs --follow app

reset-db: ## Recreate the database with fresh sample data (deletes the database volume)
	docker compose down --volumes
	$(MAKE) up

install: ## Install front-end dependencies and .NET tools
	npm ci
	cd $(BACKEND) && dotnet tool restore

dev: install ## Database in Docker; API and Vite dev server locally with reload
	docker compose up --detach --wait db
	@trap 'kill 0' EXIT; \
	  (cd $(BACKEND) && ConnectionStrings__Pinmark='$(DEV_CONNECTION)' dotnet watch run --project src/Pinmark.Api) & \
	  npm run dev --workspace frontend & \
	  wait

test: test-backend test-frontend ## Run every test suite

test-backend: ## Run backend unit and integration tests (needs Docker for PostgreSQL)
	cd $(BACKEND) && dotnet test

test-frontend: ## Run front-end unit and component tests
	npm test --workspace frontend

e2e: up ## Run the Playwright end-to-end tests against the Compose stack
	npx --workspace frontend playwright install chromium
	npm run test:e2e --workspace frontend

lint: ## Run every formatter check, linter and type check
	npm run format:check
	npm run lint --workspace frontend
	npm run typecheck --workspace frontend
	cd $(BACKEND) && dotnet format --verify-no-changes

format: ## Format all code
	npm run format
	cd $(BACKEND) && dotnet format
