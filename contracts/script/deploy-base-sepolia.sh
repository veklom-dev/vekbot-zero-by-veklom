#!/usr/bin/env bash
set -euo pipefail
export PATH="$HOME/.foundry/bin:$PATH"

ENV_FILE=".env"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "[1/3] No .env found. Generating a fresh Base Sepolia testnet wallet locally via cast..."
  WALLET_OUT="$(cast wallet new)"
  NEW_ADDR="$(printf '%s\n' "$WALLET_OUT" | sed -n 's/^Address:[[:space:]]*//p' | tr -d '\r')"
  NEW_PK="$(printf '%s\n' "$WALLET_OUT" | sed -n 's/^Private key:[[:space:]]*//p' | tr -d '\r')"
  if [[ -z "$NEW_ADDR" || -z "$NEW_PK" ]]; then
    echo "Failed to parse cast wallet new output." >&2
    exit 1
  fi
  cat > "$ENV_FILE" <<EOF
# Auto-generated Base Sepolia Testnet Config (DO NOT COMMIT)
DEPLOYER_PRIVATE_KEY=$NEW_PK
BASE_SEPOLIA_RPC_URL=https://sepolia.base.org
OWNER_ADDRESS=$NEW_ADDR
VCHIP_SIGNER_ADDRESS=$NEW_ADDR
USDC_ADDRESS=0x036CbD53842c5426634e7929541eC2318f3dCF7e
DEFILLAMA_SINK=$NEW_ADDR
BASE_SAFE_SINK=$NEW_ADDR
COMMUNITY_POOL_SINK=$NEW_ADDR
FOUNDER_VAULT_SINK=$NEW_ADDR
INITIAL_HEADROOM_USDC=230000000
EOF
  chmod 600 "$ENV_FILE" 2>/dev/null || true
  echo "FRESH_TESTNET_DEPLOYER_ADDRESS=$NEW_ADDR"
  echo "Private key saved locally to contracts/.env (never printed)."
  echo "Fund $NEW_ADDR with free Base Sepolia ETH from:"
  echo "  - https://portal.cdp.coinbase.com/products/faucet"
  echo "  - https://www.alchemy.com/faucets/base-sepolia"
  echo "Then re-run: .\\deploy-base-sepolia.ps1"
  exit 0
fi

# Strip any Windows CR characters when sourcing .env
set -a
source <(tr -d '\r' < "$ENV_FILE")
set +a

RPC="${BASE_SEPOLIA_RPC_URL:-https://sepolia.base.org}"
DEPLOYER_ADDR="$(cast wallet address --private-key "$DEPLOYER_PRIVATE_KEY" | tr -d '\r')"

if [[ "${1:-}" == "--dry-run" ]]; then
  echo "[DryRun] Simulating DeployBaseSepolia for $DEPLOYER_ADDR (no broadcast)..."
  forge script script/DeployBaseSepolia.s.sol:DeployBaseSepolia -vvv
  exit 0
fi

echo "[1/3] Checking Base Sepolia ETH balance for $DEPLOYER_ADDR ..."
BAL_WEI="$(cast balance "$DEPLOYER_ADDR" --rpc-url "$RPC" | tr -d '\r')"
echo "      Balance: $BAL_WEI wei"

if [[ -z "$BAL_WEI" || "$BAL_WEI" == "0" ]]; then
  echo "Deployer $DEPLOYER_ADDR has 0 Base Sepolia ETH."
  echo "Fund this address from a free Base Sepolia faucet, then re-run .\\deploy-base-sepolia.ps1:"
  echo "  - https://portal.cdp.coinbase.com/products/faucet"
  echo "  - https://www.alchemy.com/faucets/base-sepolia"
  exit 1
fi

echo "[2/3] Broadcasting DeployBaseSepolia to Base Sepolia (Chain ID 84532)..."
forge script script/DeployBaseSepolia.s.sol:DeployBaseSepolia --rpc-url "$RPC" --broadcast -vvv
echo "[3/3] Broadcast complete! Deployed addresses saved in broadcast/DeployBaseSepolia.s.sol/84532/run-latest.json"
