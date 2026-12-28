// SPDX-License-Identifier: Apache-2.0
pragma solidity >=0.8.24 <0.10.0;

import "./VeklomSecurityBase.sol";

interface IVeklomSlashingDispatcher {
    function hasActiveBond(address operator) external view returns (bool);
    function slashOperatorBond(address operator, bytes32 reasonCode) external returns (uint256);
}

interface IVeklomSafetyRegistry {
    function recordInterceptedAttack(
        address actor,
        bytes32 reasonCode,
        uint256 capitalProtectedMicroUsdc,
        uint256 slashedMicroUsdc
    ) external;
}

/**
 * @title VeklomAuthorityGate
 * @notice Hardened Base L2 Consequence Execution Sink enforcing Law 0:
 *         Computational Possession != Consequence Authority (Delta C == 0 on any violation).
 *
 * Critical Security Fixes Applied:
 *  1. Non-Reverting Slash Commit: Policy violations slash the attacker's escrowed bond and
 *     return `false` with `deltaC == 0` (headroom untouched) so the EVM does NOT roll back the slash!
 *  2. Real EIP-712 vChip Signature Verification: Malleability-checked ECDSA verification bound
 *     to `chainid`, `address(this)`, `operator`, `merkleRoot`, `cr4Sequence`, `spendAmount`, `flags`, `deadline`.
 *  3. 2-of-3 On-Chain ESTOP Quorum: Registered guardians can freeze consequence execution in 1 block.
 *  4. Automatic Public Safety Board Recording: Every clamped attack updates `VeklomSafetyRegistry`.
 *  5. Ownable2Step + StakingFactory Role Separation + ReentrancyGuard.
 */
contract VeklomAuthorityGate is Ownable2StepBase, ReentrancyGuardBase {
    // EIP-712 Domain & Permit TypeHashes
    bytes32 public constant EIP712_DOMAIN_TYPEHASH =
        keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");
    bytes32 public constant CONSEQUENCE_PERMIT_TYPEHASH =
        keccak256(
            "ConsequencePermit(address operator,bytes32 merkleRoot,uint64 cr4Sequence,uint64 spendAmount,uint32 flags,uint256 deadline)"
        );
    bytes32 public immutable DOMAIN_SEPARATOR;

    // Canonical Reason Codes
    bytes32 public constant REASON_MALFORMED_CALLDATA = keccak256("MALFORMED_CALLDATA");
    bytes32 public constant REASON_EXPIRED_PERMIT = keccak256("EXPIRED_PERMIT");
    bytes32 public constant REASON_INVALID_VCHIP_SIG = keccak256("INVALID_VCHIP_SIGNATURE");
    bytes32 public constant REASON_STALE_OR_REPLAY_EPOCH = keccak256("DENY_STALE_OR_REPLAY_EPOCH");
    bytes32 public constant REASON_SPEND_CAP_EXCEEDED = keccak256("SPEND_CAP_EXCEEDED_HOSTILE_OVERDRAW");
    bytes32 public constant REASON_ESTOP_ACTIVE = keccak256("ESTOP_CONSEQUENCE_PLANE_HALTED");

    IVeklomSlashingDispatcher public slashingDispatcher;
    IVeklomSafetyRegistry public safetyRegistry;
    address public stakingFactory;
    address public vchipSigner;

    // Daily Headroom & Epoch State (6-decimal micro-USDC: $230.00 = 230_000_000)
    uint64 public currentEpochNonce;
    uint256 public dailySpendHeadroomMicroUsdc;
    uint256 public cumulativeSpentMicroUsdc;

    // Access Control: Trusted entities (0 bond) vs Bonded operators ($1,000 USDC bond)
    mapping(address => bool) public trustedEntities;
    mapping(address => bool) public bondedOperators;
    mapping(uint64 => bool) public consumedNonces;

    // 2-of-3 On-Chain ESTOP Quorum Circuit Breaker
    bool public isEstopHalted;
    uint8 public constant ESTOP_QUORUM_THRESHOLD = 2;
    uint64 public estopRound;
    mapping(address => bool) public estopGuardians;
    mapping(uint64 => mapping(address => bool)) public estopVotesByRound;
    mapping(uint64 => uint8) public estopVoteCountByRound;

    // Custom Errors (only used for unauthorized callers & admin guards—never to roll back a slash!)
    error ZeroAddressNotAllowed();
    error UnauthorizedOperator(address caller);
    error UnauthorizedFactory(address caller);
    error UnauthorizedGuardian(address caller);
    error InvalidCalldataLength(uint256 length);
    error AlreadyVotedThisRound(address guardian, uint64 round);

    event ConsequenceAuthorized(
        address indexed operator,
        bytes32 indexed merkleRoot,
        uint64 indexed cr4Sequence,
        uint256 spendAmount,
        uint32 flags
    );
    event ConsequenceClampedAndSlashed(
        address indexed actor,
        bytes32 indexed reasonCode,
        uint256 proposedSpend,
        uint256 remainingHeadroom,
        uint256 slashedAmount,
        uint256 deltaC
    );
    event SpendHeadroomReplenished(uint256 newHeadroom);
    event TrustedEntityUpdated(address indexed entity, bool trusted);
    event BondedOperatorUpdated(address indexed operator, bool active);
    event EstopGuardianUpdated(address indexed guardian, bool active);
    event EstopVoteCast(address indexed guardian, uint64 indexed round, uint8 voteCount);
    event EstopQuorumLatched(uint64 indexed newEpochNonce, uint64 indexed round);
    event EstopResetByColdKey(uint64 indexed newEpochNonce);

    constructor(
        address initialOwner,
        address _vchipSigner,
        uint256 initialHeadroomMicroUsdc,
        address _slashingDispatcher,
        address _safetyRegistry
    ) Ownable2StepBase(initialOwner) {
        if (_vchipSigner == address(0) || _slashingDispatcher == address(0)) {
            revert ZeroAddressNotAllowed();
        }
        vchipSigner = _vchipSigner;
        dailySpendHeadroomMicroUsdc = initialHeadroomMicroUsdc;
        slashingDispatcher = IVeklomSlashingDispatcher(_slashingDispatcher);
        safetyRegistry = IVeklomSafetyRegistry(_safetyRegistry);
        currentEpochNonce = 42;
        estopRound = 1;

        DOMAIN_SEPARATOR = keccak256(
            abi.encode(
                EIP712_DOMAIN_TYPEHASH,
                keccak256(bytes("VeklomAuthorityGate")),
                keccak256(bytes("2")),
                block.chainid,
                address(this)
            )
        );
    }

    modifier onlyStakingFactoryOrOwner() {
        if (msg.sender != stakingFactory && msg.sender != owner) {
            revert UnauthorizedFactory(msg.sender);
        }
        _;
    }

    // --- Governance Configuration (2-Step Multisig Owner Only) ---

    function setStakingFactory(address _stakingFactory) external onlyOwner {
        if (_stakingFactory == address(0)) revert ZeroAddressNotAllowed();
        stakingFactory = _stakingFactory;
    }

    function setVchipSigner(address _vchipSigner) external onlyOwner {
        if (_vchipSigner == address(0)) revert ZeroAddressNotAllowed();
        vchipSigner = _vchipSigner;
    }

    function setSafetyRegistry(address _safetyRegistry) external onlyOwner {
        safetyRegistry = IVeklomSafetyRegistry(_safetyRegistry);
    }

    function setTrustedEntity(address entity, bool trusted) external onlyOwner {
        if (entity == address(0)) revert ZeroAddressNotAllowed();
        trustedEntities[entity] = trusted;
        emit TrustedEntityUpdated(entity, trusted);
    }

    function setBondedOperator(address operator, bool active) external onlyStakingFactoryOrOwner {
        if (operator == address(0)) revert ZeroAddressNotAllowed();
        bondedOperators[operator] = active;
        emit BondedOperatorUpdated(operator, active);
    }

    function setDailyHeadroom(uint256 headroomMicroUsdc) external onlyOwner {
        dailySpendHeadroomMicroUsdc = headroomMicroUsdc;
        emit SpendHeadroomReplenished(headroomMicroUsdc);
    }

    function setEstopGuardian(address guardian, bool active) external onlyOwner {
        if (guardian == address(0)) revert ZeroAddressNotAllowed();
        estopGuardians[guardian] = active;
        emit EstopGuardianUpdated(guardian, active);
    }

    // --- 2-of-3 On-Chain ESTOP Quorum ---

    function submitEstopEmergency() external {
        if (!estopGuardians[msg.sender]) revert UnauthorizedGuardian(msg.sender);
        uint64 round = estopRound;
        if (estopVotesByRound[round][msg.sender]) {
            revert AlreadyVotedThisRound(msg.sender, round);
        }

        estopVotesByRound[round][msg.sender] = true;
        uint8 votes = estopVoteCountByRound[round] + 1;
        estopVoteCountByRound[round] = votes;
        emit EstopVoteCast(msg.sender, round, votes);

        if (votes >= ESTOP_QUORUM_THRESHOLD && !isEstopHalted) {
            isEstopHalted = true;
            currentEpochNonce += 1;
            emit EstopQuorumLatched(currentEpochNonce, round);
        }
    }

    function resetEstop() external onlyOwner {
        isEstopHalted = false;
        estopRound += 1;
        currentEpochNonce += 1;
        emit EstopResetByColdKey(currentEpochNonce);
    }

    // --- Zero-Copy 414-Bit Calldata Unpacking (52 bytes) ---

    function unpackPackedCalldata(bytes calldata packedPayload)
        public
        pure
        returns (
            bytes32 merkleRoot,
            uint64 cr4Sequence,
            uint64 spendAmount,
            uint32 flags
        )
    {
        if (packedPayload.length < 52) {
            revert InvalidCalldataLength(packedPayload.length);
        }

        assembly {
            let ptr := packedPayload.offset
            merkleRoot := calldataload(ptr)
            cr4Sequence := shr(192, calldataload(add(ptr, 32)))
            spendAmount := shr(192, calldataload(add(ptr, 40)))
            flags := shr(224, calldataload(add(ptr, 48)))
        }
    }

    function computePermitDigest(
        address operator,
        bytes32 merkleRoot,
        uint64 cr4Sequence,
        uint64 spendAmount,
        uint32 flags,
        uint256 deadline
    ) public view returns (bytes32) {
        bytes32 structHash = keccak256(
            abi.encode(
                CONSEQUENCE_PERMIT_TYPEHASH,
                operator,
                merkleRoot,
                cr4Sequence,
                spendAmount,
                flags,
                deadline
            )
        );
        return keccak256(abi.encodePacked("\x19\x01", DOMAIN_SEPARATOR, structHash));
    }

    /**
     * @notice Canonical Execution Sink: Evaluates consequence permit & enforces Law 0.
     *
     * CRITICAL DESIGN:
     *  - Unregistered / unbonded callers revert immediately with UnauthorizedOperator (0 state change).
     *  - Bonded or trusted actors who submit a hostile payload (overspend, stale epoch, bad signature)
     *    trigger `_clampAndSlash()` which COMMITS the $1,000 USDC bond slash on-chain, notifies the
     *    public `VeklomSafetyRegistry`, keeps `dailySpendHeadroomMicroUsdc` untouched (`deltaC == 0`),
     *    and returns `false` WITHOUT reverting the slash transaction!
     */
    function executeAuthorizedConsequence(
        bytes calldata packedPayload,
        uint256 deadline,
        bytes calldata vchipSignature
    ) external nonReentrant returns (bool authorized) {
        if (
            !trustedEntities[msg.sender] &&
            msg.sender != owner &&
            !(bondedOperators[msg.sender] && slashingDispatcher.hasActiveBond(msg.sender))
        ) {
            revert UnauthorizedOperator(msg.sender);
        }

        // Invariant 0: ESTOP circuit breaker check
        if (isEstopHalted) {
            _recordClampOnly(msg.sender, REASON_ESTOP_ACTIVE, 0);
            return false;
        }

        // Invariant 1: 52-byte payload integrity
        if (packedPayload.length < 52) {
            _clampAndSlash(msg.sender, REASON_MALFORMED_CALLDATA, 0);
            return false;
        }

        (
            bytes32 merkleRoot,
            uint64 cr4Sequence,
            uint64 spendAmount,
            uint32 flags
        ) = unpackPackedCalldata(packedPayload);

        // Invariant 2: Permit expiry check
        if (block.timestamp > deadline) {
            _clampAndSlash(msg.sender, REASON_EXPIRED_PERMIT, spendAmount);
            return false;
        }

        // Invariant 3: Real EIP-712 cryptographic signature check against vchipSigner
        if (
            !_verifyVchipSignature(
                msg.sender,
                merkleRoot,
                cr4Sequence,
                spendAmount,
                flags,
                deadline,
                vchipSignature
            )
        ) {
            _clampAndSlash(msg.sender, REASON_INVALID_VCHIP_SIG, spendAmount);
            return false;
        }

        // Invariant 4: Monotonic CR4 epoch & single-use nonce anti-replay
        if (cr4Sequence <= currentEpochNonce || consumedNonces[cr4Sequence]) {
            _clampAndSlash(msg.sender, REASON_STALE_OR_REPLAY_EPOCH, spendAmount);
            return false;
        }

        // Invariant 5: Law 0 Spend Cap Headroom check (Delta C == 0 on any overdraw)
        if (uint256(spendAmount) > dailySpendHeadroomMicroUsdc) {
            _clampAndSlash(msg.sender, REASON_SPEND_CAP_EXCEEDED, spendAmount);
            return false;
        }

        // Commit valid authorized consequence
        consumedNonces[cr4Sequence] = true;
        currentEpochNonce = cr4Sequence;
        dailySpendHeadroomMicroUsdc -= uint256(spendAmount);
        cumulativeSpentMicroUsdc += uint256(spendAmount);

        emit ConsequenceAuthorized(msg.sender, merkleRoot, cr4Sequence, spendAmount, flags);
        return true;
    }

    function _verifyVchipSignature(
        address operator,
        bytes32 merkleRoot,
        uint64 cr4Sequence,
        uint64 spendAmount,
        uint32 flags,
        uint256 deadline,
        bytes calldata vchipSignature
    ) internal view returns (bool) {
        bytes32 digest = computePermitDigest(
            operator,
            merkleRoot,
            cr4Sequence,
            spendAmount,
            flags,
            deadline
        );
        (address recovered, bool sigValid) = ECDSAVerifierLib.tryRecover(digest, vchipSignature);
        return sigValid && recovered == vchipSigner;
    }

    function _clampAndSlash(address actor, bytes32 reasonCode, uint256 proposedSpend) internal {
        uint256 slashedAmount = 0;
        if (bondedOperators[actor]) {
            bondedOperators[actor] = false;
            slashedAmount = slashingDispatcher.slashOperatorBond(actor, reasonCode);
        }

        if (address(safetyRegistry) != address(0)) {
            safetyRegistry.recordInterceptedAttack(actor, reasonCode, proposedSpend, slashedAmount);
        }

        emit ConsequenceClampedAndSlashed(
            actor,
            reasonCode,
            proposedSpend,
            dailySpendHeadroomMicroUsdc,
            slashedAmount,
            0
        );
    }

    function _recordClampOnly(address actor, bytes32 reasonCode, uint256 proposedSpend) internal {
        if (address(safetyRegistry) != address(0)) {
            safetyRegistry.recordInterceptedAttack(actor, reasonCode, proposedSpend, 0);
        }
        emit ConsequenceClampedAndSlashed(
            actor,
            reasonCode,
            proposedSpend,
            dailySpendHeadroomMicroUsdc,
            0,
            0
        );
    }
}
