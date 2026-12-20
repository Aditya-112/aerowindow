# Run from the checkout with PowerShell 7. No AWS writes in Check mode.
[CmdletBinding()]
param(
 [ValidateSet("Check","Bootstrap","ConfigureClient","Deploy","Publish","Verify")][string]$Stage="Check",
 [string]$ServiceRoleArn=$env:AEROWINDOW_DEPLOY_ROLE,
 [string]$ArtifactBucket=$env:AEROWINDOW_ARTIFACT_BUCKET
)
$ErrorActionPreference="Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)
$env:AWS_PROFILE="aerowindow"
$env:AWS_DEFAULT_REGION="ap-south-1"
$env:AWS_REGION="ap-south-1"
$env:AWS_PAGER=""
$env:SAM_CLI_TELEMETRY="0"
$env:VITE_PUBLIC_SNAPSHOT="0"
$env:BEDROCK_MODEL_ID=""
$env:BEDROCK_MODEL_ARN=""
$env:OPENAQ_PARAMETER="/aerowindow/openaq-api-key"
$env:VITE_AUTH_AUTHORITY="https://cognito-idp.ap-south-1.amazonaws.com/ap-south-1_BSq395Bw7"
$pool="ap-south-1_BSq395Bw7"
$stack="aerowindow"
$branch="main"
$npm=if($IsWindows){"npm.cmd"}else{"npm"}
$localSam=@(".tools/Scripts/sam.exe",".tools/bin/sam")|Where-Object {Test-Path $_}|Select-Object -First 1
$sam=if($localSam){(Resolve-Path $localSam).Path}else{"sam"}
function Invoke-PilotAws {
 $result=& aws @args --profile aerowindow --region ap-south-1 --output json
 if($LASTEXITCODE -ne 0){throw "AWS failed for $($args[0]) $($args[1]). Stop and review the preceding error."}
 if($result){return ($result -join "`n"|ConvertFrom-Json -Depth 60)}
}
function Invoke-PilotCheck {
 param([string]$Program,[string[]]$Arguments)
 & $Program @Arguments | Out-Host
 if($LASTEXITCODE -ne 0){throw "$Program failed. Release stopped."}
}
$identity=Invoke-PilotAws sts get-caller-identity
if($identity.Arn -notmatch 'assumed-role/AWSReservedSSO_AeroWindowDeveloper_' -or $identity.Account -ne "509818463939"){throw "Unexpected SSO account or role"}
$env:VITE_AUTH_CLIENT_ID=node --env-file-if-exists=.env -p "process.env.VITE_AUTH_CLIENT_ID || ''"
if ($LASTEXITCODE -ne 0 -or $env:VITE_AUTH_CLIENT_ID -notmatch '^[a-z0-9]{1,128}$') {throw "Set VITE_AUTH_CLIENT_ID to the existing public Cognito app client ID."}
$metadata=Invoke-RestMethod "$env:VITE_AUTH_AUTHORITY/.well-known/openid-configuration"
if ($metadata.issuer -cne $env:VITE_AUTH_AUTHORITY) {throw "Issuer mismatch"}
$env:VITE_COGNITO_LOGIN_ORIGIN=([uri]$metadata.authorization_endpoint).GetLeftPart([System.UriPartial]::Authority)
$client=(Invoke-PilotAws cognito-idp describe-user-pool-client --user-pool-id $pool --client-id $env:VITE_AUTH_CLIENT_ID).UserPoolClient
if($client.ClientSecret -or $client.ClientName -cne "AeroWindow" -or !$client.AllowedOAuthFlowsUserPoolClient -or ($client.AllowedOAuthFlows -join ',') -ne "code" -or "openid" -notin $client.AllowedOAuthScopes -or "email" -notin $client.AllowedOAuthScopes -or "COGNITO" -notin $client.SupportedIdentityProviders){throw "Incompatible Cognito client. No changes made."}
$inventory=Invoke-PilotAws cloudformation list-stacks
$active=@($inventory.StackSummaries|Where-Object {$_.StackStatus -ne "DELETE_COMPLETE" -and $_.StackName -match "aerowindow"})
if($active.Count -gt 1 -or ($active.Count -eq 1 -and $active[0].StackName -cne $stack)){throw "Inspect existing AeroWindow stacks before continuing"}
$apps=@((Invoke-PilotAws amplify list-apps).apps|Where-Object {$_.name -eq "AeroWindow"})
if($apps.Count -gt 1 -or ($apps.Count -and $apps[0].repository)){throw "Review hosting manually to avoid replacing a connected app"}
$app=$apps|Select-Object -First 1
if($Stage -eq "Bootstrap"){
 Invoke-PilotCheck $sam @("validate","--lint","-t","infrastructure/template.yaml","--region","ap-south-1")
 Invoke-PilotCheck $npm @("run","check:live")
 Invoke-PilotCheck "node" @("scripts/secure-parameter.mjs")
 if(!$app){$app=(Invoke-PilotAws amplify create-app --name AeroWindow --tags Project=AeroWindow --platform WEB --no-enable-branch-auto-build).app}
 if(!$app.appId){throw "Amplify did not return an app ID"}
 Write-Host "Target Amplify app $($app.appId). Limit branch and deployment permissions to this app."
 $branches=(Invoke-PilotAws amplify list-branches --app-id $app.appId).branches
 if($branch -notin $branches.branchName){
   Invoke-PilotAws amplify create-branch --app-id $app.appId --branch-name $branch --stage PRODUCTION --no-enable-auto-build | Out-Null
 }
}
if($app){
 if($app.defaultDomain -notmatch '^[a-z0-9]+\.amplifyapp\.com$'){throw "Unexpected hosting domain"}
 $env:ALLOWED_ORIGIN="https://$branch.$($app.defaultDomain)"
 Write-Host "Frontend $env:ALLOWED_ORIGIN"
 if($Stage -in @("Bootstrap","ConfigureClient")){
  $redirect="$env:ALLOWED_ORIGIN/"
  if($redirect -cnotin $client.CallbackURLs -or $redirect -cnotin $client.LogoutURLs){
   $fields=(Invoke-PilotAws cognito-idp update-user-pool-client --generate-cli-skeleton input).PSObject.Properties.Name
   $changes=@{}
   foreach($field in $client.PSObject.Properties){
    if($field.Name -in $fields){$changes[$field.Name]=$field.Value}
    elseif($field.Name -notin @("LastModifiedDate","CreationDate","ClientSecret","ClientType")){throw "Unrecognized Cognito setting $($field.Name). Review manually."}
   }
   foreach($field in @("CallbackURLs","LogoutURLs")){
     $urls=@($changes[$field]|Where-Object {$_})
     if($redirect -cnotin $urls){$urls+=$redirect}
     $changes[$field]=$urls
   }
   $path=".data/pilot-client.json"
   New-Item -ItemType Directory -Force .data | Out-Null
   $changes|ConvertTo-Json -Depth 40|Set-Content -Encoding utf8NoBOM $path
   Invoke-PilotAws cognito-idp update-user-pool-client --cli-input-json "file://$path" --query "UserPoolClient.ClientName" | Out-Null
  }
 }
}else{Write-Host "No AeroWindow hosting found. Bootstrap is required."; $env:ALLOWED_ORIGIN=""}
Invoke-PilotCheck "node" @("scripts/preflight.mjs")
if(!$app){throw "Missing hosting"}
if($Stage -in @("Check","Deploy")){
 if(!$ArtifactBucket){$ArtifactBucket="aerowindow-sam-$($identity.Account)-ap-south-1"}
 if(!$ServiceRoleArn){$ServiceRoleArn="arn:aws:iam::$($identity.Account):role/AeroWindowPilotCloudFormation"}
 if(!$ServiceRoleArn.StartsWith("arn:aws:iam::$($identity.Account):role/")){throw "Use an approved CloudFormation role in the current account."}
 $location=Invoke-PilotAws s3api get-bucket-location --bucket $ArtifactBucket --expected-bucket-owner $identity.Account
 if($location.LocationConstraint -ne "ap-south-1"){throw "Packaging bucket must be in Mumbai."}
 $roles=Invoke-PilotAws iam list-roles --query "Roles[].Arn"
 if($ServiceRoleArn -cnotin $roles){throw "Missing deployment role. See MUMBAI_RELEASE.md before deploying. The existing S3 bucket must be retained."}
 Write-Host "Verified the bucket region and deployment role listing. CloudFormation still needs permission to assume the role."
}
if($Stage -in @("Check","Bootstrap","ConfigureClient")){return}
if($Stage -eq "Deploy"){
 if($active.Count){throw "Existing stack found. This pilot only creates a new stack. Inspect the stack before any update."}
 Invoke-PilotCheck $npm @("run","lint")
 Invoke-PilotCheck $npm @("test")
 Invoke-PilotCheck $npm @("run","build")
 Invoke-PilotCheck $npm @("run","build:lambda")
 Invoke-PilotCheck $sam @("build","-t","infrastructure/template.yaml","--region","ap-south-1")
 $params=@("deploy","-t",".aws-sam/build/template.yaml","--region","ap-south-1","--stack-name",$stack,"--profile","aerowindow","--capabilities","CAPABILITY_IAM","--confirm-changeset","--disable-rollback")
 if($ArtifactBucket){$params+=@("--s3-bucket",$ArtifactBucket)}else{$params+="--resolve-s3"}
 if($ServiceRoleArn){$params+=@("--role-arn",$ServiceRoleArn)}
 $params+=@("--parameter-overrides","AllowedOrigin=$env:ALLOWED_ORIGIN","JwtIssuer=$env:VITE_AUTH_AUTHORITY","JwtAudience=$env:VITE_AUTH_CLIENT_ID","OpenAQParameter=$env:OPENAQ_PARAMETER","EnableAlerts=false","ReserveConcurrency=false")
 if($ServiceRoleArn -like "*/AeroWindowPilotCloudFormation"){$params+="PilotBoundaryArn=arn:aws:iam::$($identity.Account):policy/AeroWindowPilotRuntimeBoundary"}
 Invoke-PilotCheck $sam $params
}
$deployed=(Invoke-PilotAws cloudformation describe-stacks --stack-name $stack).Stacks[0]
if($deployed.StackStatus -notin @("CREATE_COMPLETE","UPDATE_COMPLETE")){throw "Stack is not ready"}
$env:VITE_API_URL=($deployed.Outputs|Where-Object OutputKey -eq ApiUrl).OutputValue
if($env:VITE_API_URL -notmatch '^https://[a-z0-9]+\.execute-api\.ap-south-1\.amazonaws\.com$'){throw "Unexpected API origin"}
Write-Host "API $env:VITE_API_URL/api/health"
if($Stage -eq "Deploy"){
 New-Item -ItemType Directory -Force .data | Out-Null
 $fn=($deployed.Outputs|Where-Object OutputKey -eq IngestionFunctionName).OutputValue
 $invoke=Invoke-PilotAws lambda invoke --function-name $fn --cli-read-timeout 320 .data/pilot-ingestion.json
 if($invoke.FunctionError -or (Get-Content .data/pilot-ingestion.json -Raw|ConvertFrom-Json).count -lt 1){throw "Review ingestion logs"}
}
New-Item -ItemType Directory -Force .data | Out-Null
if($Stage -eq "Publish"){
 Invoke-PilotCheck "node" @("scripts/smoke.mjs","--public")
 Invoke-PilotCheck $npm @("run","build","--","--mode","aws")
 if(Test-Path dist/environment.json){throw "Unexpected static snapshot in production output"}
 Compress-Archive -Path dist/* -DestinationPath .data/pilot.zip -Force
 $job=Invoke-PilotAws amplify create-deployment --app-id $app.appId --branch-name $branch
 if(([uri]$job.zipUploadUrl).Scheme -ne "https"){throw "Expected secure upload URL"}
 try{Invoke-WebRequest -Uri $job.zipUploadUrl -Method Put -InFile .data/pilot.zip -ContentType "application/zip" -MaximumRedirection 0 | Out-Null}catch{throw "Amplify upload failed"}
 Invoke-PilotAws amplify start-deployment --app-id $app.appId --branch-name $branch --job-id $job.jobId | Out-Null
 for($i=0;$i -lt 60;$i++){
   Start-Sleep -Seconds 5
   $status=(Invoke-PilotAws amplify get-job --app-id $app.appId --branch-name $branch --job-id $job.jobId).job.summary.status
   if($status -in @("SUCCEED","FAILED","CANCELLED")){break}
 }
 if($status -ne "SUCCEED"){throw "Review Amplify deployment status $status"}
 Write-Host "Open $env:ALLOWED_ORIGIN"
}
if($Stage -eq "Verify" -and $env:SMOKE_ACCESS_TOKEN){Invoke-PilotCheck "node" @("scripts/smoke.mjs")}else{Invoke-PilotCheck "node" @("scripts/smoke.mjs","--public")}
