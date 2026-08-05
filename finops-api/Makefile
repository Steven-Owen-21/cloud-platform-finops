.PHONY: start dev test test-unit test-properties test-integration lint lint-fix format build docker-build docker-run docker-up docker-down seed clean

# Application
start:
	node src/index.mjs

dev:
	node --watch src/index.mjs

# Testing
test:
	npx vitest --run

test-unit:
	npx vitest --run tests/unit

test-properties:
	npx vitest --run tests/properties

test-integration:
	npx vitest --run tests/integration

# Code quality
lint:
	npx eslint src/ tests/

lint-fix:
	npx eslint src/ tests/ --fix

format:
	npx prettier --write src/ tests/

# Build
build:
	npm ci --omit=dev

# Docker
docker-build:
	docker build -t finops-api:latest .

docker-run:
	docker run --rm -p 3000:3000 --env-file .env finops-api:latest

# Docker Compose (local development stack)
docker-up:
	docker compose up -d

docker-down:
	docker compose down

seed:
	bash scripts/seed-dynamodb.sh

# Cleanup
clean:
	rm -rf node_modules dist
