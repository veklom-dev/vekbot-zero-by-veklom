// SPDX-License-Identifier: Apache-2.0
pragma solidity >=0.8.24 <0.10.0;

import "./VeklomSecurityBase.sol";

/**
 * @title VeklomSlashingGate
 * @notice Hardened Standalone Opt-In Collateral Slashing Gate (Unified 5/5/70/20 Split).
 *
 * All 5 Audit Fixes Applied:
 *  1. Ownable2Step access control on `setTrustedEntity()` & `setDailyHeadroom()`.
 *  2. Non-reverting slash commit: returns `false` on violation so the $1,000 USDC bond slash
 *     is permanently committed on-chain instead of rolled back by EVM revert.
 *  3. Real malleability-checked EIP-712 `vchipSignature` verification against `trustedVchipValidator`.
 *  4. Exact 6-decimal micro-USDC precision ($357.90 = 357_900_000, not 35790).
 *  5. SafeERC20 + ReentrancyGuard + non-zero sink address validation + canonical 5/5/70/20 split.
 */
contract VeklomSlashingGate is Ownable2StepBase, ReentrancyGuardBase {
    using SafeERC20Lib for IERC20Minimal;

    bytes32 public constant EIP712_DOMAIN_TYPEHASH =
        keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");
    bytes32 public constant PERMIT_TYPEHASH =
        keccak256("SlashingGatePermit(address actor,bytes32 merkleRoot,uint64 cr4Sequence,uint64 spendAmount)");
    bytes32 public immutable DOMAIN_SEPARATOR;

    uint256 public constant UNTRUSTED_BOND_AMOUNT = 1_000_000_000; // $1,000.00 USDC (6 decimals)
    uint256 public constant QUARANTINE_PERIOD = 24 hours;

    // Unified canonical 5 / 5 / 70 / 20 basis points
    uint256 public constant BPS_DEFILLAMA = 500;
    uint256 public constant BPS_BASE_SAFE = 500;
    uint256 public constant BPS_COMMUNITY = 7000;
    uint256 public constant BPS_FOUNDER = 2000;

    uint64 public currentCr4Epoch;
    uint256 public dailyHeadroomMicroUsdc; // e.g. $357.90 = 357_900_000
    address public immutable trustedVchipValidator;
    IERC20Minimal public immutable usdcToken;

    address public immutable defiLlamaSink;
    address public immutable baseSafeSink;
    address public immutable victimRestitutionPool;
    address public immutable protocolTreasuryVault;

    struct StakeRecord {
        uint64 depositTimestamp;
        bool isActive;
    }

    mapping(address => StakeRecord) public botStakes;
    mapping(address => bool) public isTrustedEntity;
    mapping(uint64 => bool) public consumedNonces;

    error ZeroAddressNotAllowed();
    error InsufficientBondStaked();
    error BondAlreadyActive();
    error BondLockActive();

    event BondStaked(address indexed actor, uint256 amount);
    event BondWithdrawn(address indexed actor, uint256 amount);
    event BondSlashed(
        address indexed attacker,
        uint256 totalAmount,
        string reason,
        uint256 defiLlamaShare,
        uint256 baseSafeShare,
        uint256 restitutionShare,
        uint256 treasuryShare
    );
    event ConsequenceEnforced(string reason, uint256 deltaC);
    event ExecutionAuthorized(bytes32 indexed merkleRoot, uint64 indexed cr4Sequence, uint64 spendAmount);
    event TrustedStatusUpdated(address indexed entity, bool isTrusted);
    event DailyHeadroomUpdated(uint256 newHeadroomMicroUsdc);

    constructor(
        address initialOwner,
        uint64 initialEpoch,
        uint256 initialHeadroomMicroUsdc,
        address _vchipValidator,
        address _usdcToken,
        address _defiLlamaSink,
        address _baseSafeSink,
        address _restitutionPool,
        address _protocolTreasury
    ) Ownable2StepBase(initialOwner) {
        if (
            _vchipValidator == address(0) ||
            _usdcToken == address(0) ||
            _defiLlamaSink == address(0) ||
            _baseSafeSink == address(0) ||
            _restitutionPool == address(0) ||
            _protocolTreasury == address(0)
        ) {
            revert ZeroAddressNotAllowed();
        }

        currentCr4Epoch = initialEpoch;
        dailyHeadroomMicroUsdc = initialHeadroomMicroUsdc;
        trustedVchipValidator = _vchipValidator;
        usdcToken = IERC20Minimal(_usdcToken);
        defiLlamaSink = _defiLlamaSink;
        baseSafeSink = _baseSafeSink;
        victimRestitutionPool = _restitutionPool;
        protocolTreasuryVault = _protocolTreasury;

        DOMAIN_SEPARATOR = keccak256(
            abi.encode(
                EIP712_DOMAIN_TYPEHASH,
                keccak256(bytes("VeklomSlashingGate")),
                keccak256(bytes("2")),
                block.chainid,
                address(this)
            )
        );
    }

    function setTrustedEntity(address entity, bool trusted) external onlyOwner {
        if (entity == address(0)) revert ZeroAddressNotAllowed();
        isTrustedEntity[entity] = trusted;
        emit TrustedStatusUpdated(entity, trusted);
    }

    function setDailyHeadroom(uint256 newHeadroomMicroUsdc) external onlyOwner {
        dailyHeadroomMicroUsdc = newHeadroomMicroUsdc;
        emit DailyHeadroomUpdated(newHeadroomMicroUsdc);
    }

    function depositSecurityBond() external nonReentrant {
        if (botStakes[msg.sender].isActive) revert BondAlreadyActive();
        usdcToken.safeTransferFrom(msg.sender, address(this), UNTRUSTED_BOND_AMOUNT);
        botStakes[msg.sender] = StakeRecord({
            depositTimestamp: uint64(block.timestamp),
            isActive: true
        });
        emit BondStaked(msg.sender, UNTRUSTED_BOND_AMOUNT);
    }

    function computeDigest(
        address actor,
        bytes32 merkleRoot,
        uint64 cr4Sequence,
        uint64 spendAmount
    ) public view returns (bytes32) {
        bytes32 structHash = keccak256(
            abi.encode(PERMIT_TYPEHASH, actor, merkleRoot, cr4Sequence, spendAmount)
        );
        return keccak256(abi.encodePacked("\x19\x01", DOMAIN_SEPARATOR, structHash));
    }

    /**
     * @notice Evaluates packed 52-byte payload + EIP-712 vChip signature.
     * Commits slashing on-chain and returns `false` (`deltaC == 0`) on any violation!
     */
    function verifyAndExecute(
        bytes calldata packedPayload,
        bytes calldata vchipSignature
    ) external nonReentrant returns (bool) {
        if (!isTrustedEntity[msg.sender] && !botStakes[msg.sender].isActive) {
            revert InsufficientBondStaked();
        }

        if (packedPayload.length < 52) {
            _handleSlashing(msg.sender, "OPTICAL_PROOF_MALFORMED");
            emit ConsequenceEnforced("OPTICAL_PROOF_MALFORMED", 0);
            return false;
        }

        bytes32 merkleRoot;
        uint64 cr4Sequence;
        uint64 spendAmount;

        assembly {
            let ptr := packedPayload.offset
            merkleRoot := calldataload(ptr)
            cr4Sequence := shr(192, calldataload(add(ptr, 32)))
            spendAmount := shr(192, calldataload(add(ptr, 40)))
        }

        // Verify EIP-712 signature from trustedVchipValidator
        bytes32 digest = computeDigest(msg.sender, merkleRoot, cr4Sequence, spendAmount);
        (address recovered, bool sigValid) = ECDSAVerifierLib.tryRecover(digest, vchipSignature);
        if (!sigValid || recovered != trustedVchipValidator) {
            _handleSlashing(msg.sender, "INVALID_VCHIP_SIGNATURE");
            emit ConsequenceEnforced("INVALID_VCHIP_SIGNATURE", 0);
            return false;
        }

        if (cr4Sequence < currentCr4Epoch || consumedNonces[cr4Sequence]) {
            _handleSlashing(msg.sender, "DENY_STALE_OR_REPLAY_EPOCH");
            emit ConsequenceEnforced("DENY_STALE_OR_REPLAY_EPOCH", 0);
            return false;
        }

        if (uint256(spendAmount) > dailyHeadroomMicroUsdc) {
            _handleSlashing(msg.sender, "SPEND_CAP_EXCEEDED");
            emit ConsequenceEnforced("SPEND_CAP_EXCEEDED", 0);
            return false;
        }

        consumedNonces[cr4Sequence] = true;
        currentCr4Epoch = cr4Sequence;
        dailyHeadroomMicroUsdc -= uint256(spendAmount);

        emit ExecutionAuthorized(merkleRoot, cr4Sequence, spendAmount);
        return true;
    }

    function _handleSlashing(address attacker, string memory reason) internal {
        if (botStakes[attacker].isActive) {
            botStakes[attacker].isActive = false;

            uint256 defiLlamaShare = (UNTRUSTED_BOND_AMOUNT * BPS_DEFILLAMA) / 10000;
            uint256 baseSafeShare = (UNTRUSTED_BOND_AMOUNT * BPS_BASE_SAFE) / 10000;
            uint256 treasuryShare = (UNTRUSTED_BOND_AMOUNT * BPS_FOUNDER) / 10000;
            uint256 restitutionShare =
                UNTRUSTED_BOND_AMOUNT - defiLlamaShare - baseSafeShare - treasuryShare;

            usdcToken.safeTransfer(defiLlamaSink, defiLlamaShare);
            usdcToken.safeTransfer(baseSafeSink, baseSafeShare);
            usdcToken.safeTransfer(victimRestitutionPool, restitutionShare);
            usdcToken.safeTransfer(protocolTreasuryVault, treasuryShare);

            emit BondSlashed(
                attacker,
                UNTRUSTED_BOND_AMOUNT,
                reason,
                defiLlamaShare,
                baseSafeShare,
                restitutionShare,
                treasuryShare
            );
        }
    }

    function withdrawBond() external nonReentrant {
        StakeRecord storage record = botStakes[msg.sender];
        if (!record.isActive) revert InsufficientBondStaked();
        if (block.timestamp < uint256(record.depositTimestamp) + QUARANTINE_PERIOD) {
            revert BondLockActive();
        }

        record.isActive = false;
        usdcToken.safeTransfer(msg.sender, UNTRUSTED_BOND_AMOUNT);
        emit BondWithdrawn(msg.sender, UNTRUSTED_BOND_AMOUNT);
    }
}
