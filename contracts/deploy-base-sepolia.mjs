import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ContractFactory, JsonRpcProvider, Wallet, formatEther } from 'ethers';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.join(__dirname, '.env');
const outDir = path.join(__dirname, 'out');
const broadcastDir = path.join(__dirname, 'broadcast', 'DeployBaseSepolia.s.sol', '84532');

function loadEnv(p) {
  const map = {};
  for (const raw of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const idx = line.indexOf('=');
    if (idx > 0) map[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  return map;
}

function loadArtifact(solFile, contractName) {
  const p = path.join(outDir, solFile, `${contractName}.json`);
  const j = JSON.parse(fs.readFileSync(p, 'utf8'));
  return { abi: j.abi, bytecode: j.bytecode.object };
}

const cfg = loadEnv(envPath);
const rpc = cfg.BASE_SEPOLIA_RPC_URL || 'https://sepolia.base.org';
const provider = new JsonRpcProvider(rpc, 84532);
const wallet = new Wallet(cfg.DEPLOYER_PRIVATE_KEY, provider);
const owner = cfg.OWNER_ADDRESS || wallet.address;
const vchipSigner = cfg.VCHIP_SIGNER_ADDRESS || wallet.address;
const usdc = cfg.USDC_ADDRESS || '0x036CbD53842c5426634e7929541eC2318f3dCF7e';
const defiLlamaSink = cfg.DEFILLAMA_SINK || wallet.address;
const baseSafeSink = cfg.BASE_SAFE_SINK || wallet.address;
const communityPool = cfg.COMMUNITY_POOL_SINK || wallet.address;
const founderVault = cfg.FOUNDER_VAULT_SINK || wallet.address;
const initialHeadroom = BigInt(cfg.INITIAL_HEADROOM_USDC || '230000000');

const bal = await provider.getBalance(wallet.address);
const feeData = await provider.getFeeData();
console.log(`DEPLOYER=${wallet.address}`);
console.log(`BALANCE_ETH=${formatEther(bal)} (${bal} wei)`);
console.log(`GAS_PRICE_WEI=${feeData.gasPrice}`);
if (bal === 0n) throw new Error('Deployer has 0 Base Sepolia ETH');

// 1. VeklomSafetyRegistry
const srArt = loadArtifact('VeklomSafetyRegistry.sol', 'VeklomSafetyRegistry');
const srFactory = new ContractFactory(srArt.abi, srArt.bytecode, wallet);
const safetyRegistry = await srFactory.deploy(owner);
await safetyRegistry.waitForDeployment();
const srAddr = await safetyRegistry.getAddress();
console.log(`1_SAFETY_REGISTRY=${srAddr} tx=${safetyRegistry.deploymentTransaction().hash}`);

// 2. VeklomEthicalSlashingDispatcher
const sdArt = loadArtifact('VeklomEthicalSlashingDispatcher.sol', 'VeklomEthicalSlashingDispatcher');
const sdFactory = new ContractFactory(sdArt.abi, sdArt.bytecode, wallet);
const slashingDispatcher = await sdFactory.deploy(owner, usdc, defiLlamaSink, baseSafeSink, communityPool, founderVault);
await slashingDispatcher.waitForDeployment();
const sdAddr = await slashingDispatcher.getAddress();
console.log(`2_SLASHING_DISPATCHER=${sdAddr} tx=${slashingDispatcher.deploymentTransaction().hash}`);

// 3. VeklomAuthorityGate
const agArt = loadArtifact('VeklomAuthorityGate.sol', 'VeklomAuthorityGate');
const agFactory = new ContractFactory(agArt.abi, agArt.bytecode, wallet);
const authorityGate = await agFactory.deploy(owner, vchipSigner, initialHeadroom, sdAddr, srAddr);
await authorityGate.waitForDeployment();
const agAddr = await authorityGate.getAddress();
console.log(`3_AUTHORITY_GATE=${agAddr} tx=${authorityGate.deploymentTransaction().hash}`);

// 4. OperatorStakingFactory
const sfArt = loadArtifact('OperatorStakingFactory.sol', 'OperatorStakingFactory');
const sfFactory = new ContractFactory(sfArt.abi, sfArt.bytecode, wallet);
const stakingFactory = await sfFactory.deploy(agAddr, sdAddr);
await stakingFactory.waitForDeployment();
const sfAddr = await stakingFactory.getAddress();
console.log(`4_STAKING_FACTORY=${sfAddr} tx=${stakingFactory.deploymentTransaction().hash}`);

// 5. Wire cross-contract permissions
const wireTxs = {};
if (owner.toLowerCase() === wallet.address.toLowerCase()) {
  const tx1 = await safetyRegistry.setAuthorizedGate(agAddr, true);
  await tx1.wait();
  wireTxs.setAuthorizedGate = tx1.hash;

  const tx2 = await slashingDispatcher.setAuthorityGate(agAddr);
  await tx2.wait();
  wireTxs.setAuthorityGate = tx2.hash;

  const tx3 = await slashingDispatcher.setStakingFactory(sfAddr);
  await tx3.wait();
  wireTxs.setStakingFactory = tx3.hash;

  const tx4 = await authorityGate.setStakingFactory(sfAddr);
  await tx4.wait();
  wireTxs.setStakingFactoryOnGate = tx4.hash;
  console.log('5_WIRING=COMPLETE');
}

const finalBal = await provider.getBalance(wallet.address);
fs.mkdirSync(broadcastDir, { recursive: true });
const receipt = {
  chainId: 84532,
  network: 'base-sepolia',
  rpc,
  timestamp: new Date().toISOString(),
  deployer: wallet.address,
  owner,
  usdc,
  initialHeadroomUsdc: initialHeadroom.toString(),
  contracts: {
    VeklomSafetyRegistry: { address: srAddr, tx: safetyRegistry.deploymentTransaction().hash },
    VeklomEthicalSlashingDispatcher: { address: sdAddr, tx: slashingDispatcher.deploymentTransaction().hash },
    VeklomAuthorityGate: { address: agAddr, tx: authorityGate.deploymentTransaction().hash },
    OperatorStakingFactory: { address: sfAddr, tx: stakingFactory.deploymentTransaction().hash }
  },
  wiringTxs: wireTxs,
  balanceBeforeEth: formatEther(bal),
  balanceAfterEth: formatEther(finalBal)
};
const outFile = path.join(broadcastDir, 'run-latest.json');
fs.writeFileSync(outFile, JSON.stringify(receipt, null, 2), 'utf8');
console.log(`RECEIPT_SAVED=${outFile}`);
console.log(`BALANCE_AFTER_ETH=${formatEther(finalBal)}`);
