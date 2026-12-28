# Turnkey Base Sepolia Testnet Deployment Runner for VEKLOM Fabric / VekBOT-Zero
# Usage:
#   .\deploy-base-sepolia.ps1              # Generates wallet if needed, checks balance, broadcasts if funded
#   .\deploy-base-sepolia.ps1 -DryRun      # Runs local Forge simulation without broadcasting

param(
  [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
$arg = if ($DryRun) { '--dry-run' } else { '' }
& wsl --cd "$PSScriptRoot" -e bash -lc "tr -d '\r' < script/deploy-base-sepolia.sh | bash -s -- $arg"
exit $LASTEXITCODE
