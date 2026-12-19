.PHONY: build-lambda validate-infrastructure
build-lambda:
	npm run build:lambda
validate-infrastructure: build-lambda
	SAM_CLI_TELEMETRY=0 __SAM_CLI_APP_DIR="$(CURDIR)/.aws-sam/config" .tools/bin/sam validate --lint --template-file infrastructure/template.yaml --region ap-south-1
	NPM_CONFIG_CACHE="$(CURDIR)/.aws-sam/npm-cache" SAM_CLI_TELEMETRY=0 __SAM_CLI_APP_DIR="$(CURDIR)/.aws-sam/config" .tools/bin/sam build --template-file infrastructure/template.yaml --region ap-south-1
