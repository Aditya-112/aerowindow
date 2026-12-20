.PHONY: build-lambda validate-infrastructure
SAM ?= $(if $(wildcard .tools/bin/sam),.tools/bin/sam,sam)
build-lambda:
	npm run build:lambda
validate-infrastructure: build-lambda
	SAM_CLI_TELEMETRY=0 __SAM_CLI_APP_DIR="$(CURDIR)/.aws-sam/config" "$(SAM)" validate --lint --template-file infrastructure/template.yaml --region ap-south-1
	NPM_CONFIG_CACHE="$(CURDIR)/.aws-sam/npm-cache" SAM_CLI_TELEMETRY=0 __SAM_CLI_APP_DIR="$(CURDIR)/.aws-sam/config" "$(SAM)" build --template-file infrastructure/template.yaml --region ap-south-1
