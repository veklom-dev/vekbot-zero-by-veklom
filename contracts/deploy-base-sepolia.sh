#!/usr/bin/env bash
set -euo pipefail

# One-command Base Sepolia deployment runner for VEKLOM contracts.
# Run from WSL inside: /mnt/c/Users/veklom/Downloads/vekbot-zero-&-veklom-fabric (1)/contracts

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if ! command -v forge >/dev/null 2>&1; then
  if [ -x "$HOME/.foundry/bin/forge" ]; then
    export PATH="$HOME/.foundry/bin:$PATH"
  else
    echo "ERROR: forge not found. Install Foundry first: curl -L https://foundry.paradigm.xyz | bash && foundryup"
    exit 1
  fi
fi

if [ ! -f .env ]; then
  cp .env.example .env
  echo "Created .env from .env.example."
  echo "Fill in DEPLOYER_PRIVATE_KEY (testnet only!), VCHIP_SIGNER_ADDRESS, and the 4 sink addresses, then re-run this script."
  exit 1
fi

set -a
# shellcheck disable=SC1091
source .env
set +a

RPC_URL="${BASE_SEPOLIA_RPC_URL:-https://sepolia.base.org}"

echo "==> Running Base Sepolia dry-run..."
forge script script/DeployBaseSepolia.s.sol --rpc-url "$RPC_URL"

if [ "${BROADCAST:-0}" = "1" ]; then
  echo "==> Broadcasting to Base Sepolia..."
  forge script script/DeployBaseSepolia.s.sol --rpc-url "$RPC_URL" --broadcast -vvv
else
  echo ""
  echo "Dry-run succeeded. To broadcast live to Base Sepolia, run:"
  echo "  BROADCAST=1 ./deploy-base-sepolia.sh"
fi
