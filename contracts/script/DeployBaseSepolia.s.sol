// SPDX-License-Identifier: Apache-2.0
pragma solidity >=0.8.24 <0.10.0;

import "../src/VeklomSafetyRegistry.sol";
import "../src/VeklomEthicalSlashingDispatcher.sol";
import "../src/VeklomAuthorityGate.sol";
import "../src/OperatorStakingFactory.sol";

interface Vm {
    function envUint(string calldata name) external view returns (uint256);
    function envAddress(string calldata name) external view returns (address);
    function envOr(string calldata name, address defaultValue) external view returns (address);
    function envOr(string calldata name, uint256 defaultValue) external view returns (uint256);
    function addr(uint256 privateKey) external pure returns (address);
    function startBroadcast(uint256 privateKey) external;
    function stopBroadcast() external;
}

/**
 * @title DeployBaseSepolia
 * @notice Deploys and wires the full VEKLOM Fabric / VekBOT-Zero contract suite on Base Sepolia (or any EVM testnet).
 *
 * Required environment variables:
 *   DEPLOYER_PRIVATE_KEY      — Private key of the funded testnet deployer wallet
 *   OWNER_ADDRESS             — Optional (defaults to deployer address)
 *   VCHIP_SIGNER_ADDRESS      — Optional (defaults to deployer address)
 *   USDC_ADDRESS              — Optional (defaults to Base Sepolia USDC 0x036CbD53842c5426634e7929541eC2318f3dCF7e)
 *   DEFILLAMA_SINK            — Optional (defaults to deployer address on testnet)
 *   BASE_SAFE_SINK            — Optional (defaults to deployer address on testnet)
 *   COMMUNITY_POOL_SINK       — Optional (defaults to deployer address on testnet)
 *   FOUNDER_VAULT_SINK        — Optional (defaults to deployer address on testnet)
 *   INITIAL_HEADROOM_USDC     — Optional in 6-decimal micro-USDC (defaults to 230_000_000 = $230.00)
 */
contract DeployBaseSepolia {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    // Official Circle USDC on Base Sepolia (Chain ID 84532)
    address private constant BASE_SEPOLIA_USDC = 0x036CbD53842c5426634e7929541eC2318f3dCF7e;

    struct DeployConfig {
        uint256 deployerKey;
        address deployer;
        address owner;
        address vchipSigner;
        address usdc;
        address defiLlamaSink;
        address baseSafeSink;
        address communityPool;
        address founderVault;
        uint256 initialHeadroom;
    }

    function _loadConfig() internal view returns (DeployConfig memory cfg) {
        cfg.deployerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        cfg.deployer = vm.addr(cfg.deployerKey);
        cfg.owner = vm.envOr("OWNER_ADDRESS", cfg.deployer);
        cfg.vchipSigner = vm.envOr("VCHIP_SIGNER_ADDRESS", cfg.deployer);
        cfg.usdc = vm.envOr("USDC_ADDRESS", BASE_SEPOLIA_USDC);
        cfg.defiLlamaSink = vm.envOr("DEFILLAMA_SINK", cfg.deployer);
        cfg.baseSafeSink = vm.envOr("BASE_SAFE_SINK", cfg.deployer);
        cfg.communityPool = vm.envOr("COMMUNITY_POOL_SINK", cfg.deployer);
        cfg.founderVault = vm.envOr("FOUNDER_VAULT_SINK", cfg.deployer);
        cfg.initialHeadroom = vm.envOr("INITIAL_HEADROOM_USDC", uint256(230_000_000));
    }

    function run()
        external
        returns (
            VeklomSafetyRegistry safetyRegistry,
            VeklomEthicalSlashingDispatcher slashingDispatcher,
            VeklomAuthorityGate authorityGate,
            OperatorStakingFactory stakingFactory
        )
    {
        DeployConfig memory cfg = _loadConfig();

        vm.startBroadcast(cfg.deployerKey);

        // 1. Public Zero-Loss Safety Board
        safetyRegistry = new VeklomSafetyRegistry(cfg.owner);

        // 2. USDC Bond Escrow & 5/5/70/20 Slashing Dispatcher
        slashingDispatcher = new VeklomEthicalSlashingDispatcher(
            cfg.owner,
            cfg.usdc,
            cfg.defiLlamaSink,
            cfg.baseSafeSink,
            cfg.communityPool,
            cfg.founderVault
        );

        // 3. Consequence Execution Sink (Law 0)
        authorityGate = new VeklomAuthorityGate(
            cfg.owner,
            cfg.vchipSigner,
            cfg.initialHeadroom,
            address(slashingDispatcher),
            address(safetyRegistry)
        );

        // 4. Operator Bond Staking Factory
        stakingFactory = new OperatorStakingFactory(
            address(authorityGate),
            address(slashingDispatcher)
        );

        // 5. Wire cross-contract permissions (only valid when deployer == owner)
        if (cfg.owner == cfg.deployer) {
            safetyRegistry.setAuthorizedGate(address(authorityGate), true);
            slashingDispatcher.setAuthorityGate(address(authorityGate));
            slashingDispatcher.setStakingFactory(address(stakingFactory));
            authorityGate.setStakingFactory(address(stakingFactory));
        }

        vm.stopBroadcast();
    }
}
