#!/usr/bin/env bash
set -euo pipefail

export PATH="$HOME/.foundry/bin:$PATH"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if [ ! -f .env ]; then
  OUT="$(cast wallet new 2>&1)"
  ADDR="$(printf '%s\n' "$OUT" | grep -oE '0x[0-9a-fA-F]{40}' | head -n1)"
  PK="$(printf '%s\n' "$OUT" | grep -oE '0x[0-9a-fA-F]{64}' | head -n1)"
  if [ -z "$ADDR" ] || [ -z "$PK" ]; then
    echo "ERROR: Failed to parse cast wallet new output"
    exit 1
  fi
  cat > .env <<EOF
# Auto-generated Base Sepolia Testnet Config (DO NOT COMMIT)
DEPLOYER_PRIVATE_KEY=$PK
BASE_SEPOLIA_RPC_URL=https://sepolia.base.org
OWNER_ADDRESS=$ADDR
VCHIP_SIGNER_ADDRESS=$ADDR
USDC_ADDRESS=0x036CbD53842c5426634e7929541eC2318f3dCF7e
DEFILLAMA_SINK=$ADDR
BASE_SAFE_SINK=$ADDR
COMMUNITY_POOL_SINK=$ADDR
FOUNDER_VAULT_SINK=$ADDR
INITIAL_HEADROOM_USDC=230000000
EOF
  chmod 600 .env
  echo "GENERATED_DEPLOYER_ADDRESS=$ADDR"
else
  echo "EXISTING_ENV=1"
  grep '^OWNER_ADDRESS=' .env
fi

set -a
# shellcheck disable=SC1091
source .env
set +a

echo "==> Running Forge local dry-run (no broadcast)..."
forge script script/DeployBaseSepolia.s.sol:DeployBaseSepolia -vv
