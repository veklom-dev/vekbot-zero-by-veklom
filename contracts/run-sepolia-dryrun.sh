#!/usr/bin/env bash
set -euo pipefail
cd "/mnt/c/Users/veklom/Downloads/vekbot-zero-&-veklom-fabric (1)/contracts"
export PATH="$HOME/.foundry/bin:$PATH"

if [ ! -f .env ]; then
  OUT=$(cast wallet new)
  ADDR=$(echo "$OUT" | awk '/Address:/ {print $2}')
  PK=$(echo "$OUT" | awk '/Private key:/ {print $3}')
  cat <<EOF > .env
DEPLOYER_PRIVATE_KEY=$PK
VCHIP_SIGNER_ADDRESS=$ADDR
USDC_TOKEN_ADDRESS=0x036CbD53842c5426634e7929541eC2318f3dCF7e
DEFILLAMA_SINK_ADDRESS=$ADDR
BASE_SAFE_SINK_ADDRESS=$ADDR
COMMUNITY_POOL_ADDRESS=$ADDR
FOUNDER_VAULT_ADDRESS=$ADDR
INITIAL_EPOCH=42
INITIAL_HEADROOM_MICRO_USDC=357900000
EOF
  echo "CREATED_TESTNET_WALLET=$ADDR"
fi

set -a
source .env
set +a

DEPLOYER=$(cast wallet address --private-key "$DEPLOYER_PRIVATE_KEY")
BAL=$(cast balance "$DEPLOYER" --rpc-url https://sepolia.base.org)
echo "DEPLOYER_ADDRESS=$DEPLOYER"
echo "BASE_SEPOLIA_BALANCE_WEI=$BAL"

forge script script/DeployBaseSepolia.s.sol --rpc-url https://sepolia.base.org
