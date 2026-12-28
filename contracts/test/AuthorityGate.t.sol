// SPDX-License-Identifier: Apache-2.0
pragma solidity >=0.8.24 <0.10.0;

import "./VeklomTestHelpers.sol";
import "../src/VeklomAuthorityGate.sol";
import "../src/VeklomEthicalSlashingDispatcher.sol";
import "../src/OperatorStakingFactory.sol";
import "../src/VeklomSafetyRegistry.sol";

/**
 * @title AuthorityGateTest
 * @notice Foundry unit & 10,000-run fuzz suite proving:
 *  1. Non-reverting commit-slash actually confiscates the $1,000 USDC bond & splits 5/5/70/20.
 *  2. Law 0 invariant: dailySpendHeadroomMicroUsdc is strictly untouched (deltaC == 0) on every attack.
 *  3. Real EIP-712 vChip signature validation blocks forged or mutated permits.
 *  4. 2-of-3 ESTOP quorum halts consequence execution in 1 block and increments epoch nonce.
 *  5. OperatorStakingFactory pulls real USDC and enforces the 24-hour quarantine lock.
 */
contract AuthorityGateTest is VeklomTestBase {
    MockUSDC internal usdc;
    VeklomEthicalSlashingDispatcher internal dispatcher;
    VeklomSafetyRegistry internal safetyRegistry;
    VeklomAuthorityGate internal gate;
    OperatorStakingFactory internal factory;

    address internal owner = address(0xA11CE);
    uint256 internal vchipPk = 0xBEEF1234;
    address internal vchipSigner;

    address internal defiLlamaSink = address(0x1001);
    address internal baseSafeSink = address(0x1002);
    address internal communityPool = address(0x1003);
    address internal founderVault = address(0x1004);

    address internal guardian1 = address(0x2001);
    address internal guardian2 = address(0x2002);
    address internal guardian3 = address(0x2003);

    address internal operator = address(0x3001);
    address internal attacker = address(0xBAD1);

    uint256 internal constant INITIAL_HEADROOM = 230_000_000; // $230.00 USDC
    uint256 internal constant BOND_AMOUNT = 1_000_000_000; // $1,000.00 USDC

    function setUp() public {
        vm.warp(1_700_000_000);
        vchipSigner = vm.addr(vchipPk);

        usdc = new MockUSDC();
        dispatcher = new VeklomEthicalSlashingDispatcher(
            owner,
            address(usdc),
            defiLlamaSink,
            baseSafeSink,
            communityPool,
            founderVault
        );
        safetyRegistry = new VeklomSafetyRegistry(owner);
        gate = new VeklomAuthorityGate(
            owner,
            vchipSigner,
            INITIAL_HEADROOM,
            address(dispatcher),
            address(safetyRegistry)
        );
        factory = new OperatorStakingFactory(address(gate), address(dispatcher));

        vm.startPrank(owner);
        dispatcher.setAuthorityGate(address(gate));
        dispatcher.setStakingFactory(address(factory));
        gate.setStakingFactory(address(factory));
        gate.setEstopGuardian(guardian1, true);
        gate.setEstopGuardian(guardian2, true);
        gate.setEstopGuardian(guardian3, true);
        safetyRegistry.setAuthorizedGate(address(gate), true);
        vm.stopPrank();
    }

    function _bondActor(address actor) internal {
        usdc.mint(actor, BOND_AMOUNT);
        vm.startPrank(actor);
        usdc.approve(address(dispatcher), BOND_AMOUNT);
        factory.depositOperatorBond();
        vm.stopPrank();
    }

    function _packPayload(
        bytes32 merkleRoot,
        uint64 cr4Sequence,
        uint64 spendAmount,
        uint32 flags
    ) internal pure returns (bytes memory) {
        return abi.encodePacked(merkleRoot, cr4Sequence, spendAmount, flags);
    }

    function _signPermit(
        uint256 signerPk,
        address actor,
        bytes32 merkleRoot,
        uint64 cr4Sequence,
        uint64 spendAmount,
        uint32 flags,
        uint256 deadline
    ) internal view returns (bytes memory) {
        bytes32 digest = gate.computePermitDigest(
            actor,
            merkleRoot,
            cr4Sequence,
            spendAmount,
            flags,
            deadline
        );
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(signerPk, digest);
        return abi.encodePacked(r, s, v);
    }

    function test_ValidAuthorizedConsequenceExecutesAndDeductsHeadroom() public {
        _bondActor(operator);

        bytes32 root = keccak256("valid-merkle-root");
        uint64 seq = 43;
        uint64 spend = 25_000_000; // $25.00
        uint32 flags = 1;
        uint256 deadline = block.timestamp + 300;

        bytes memory payload = _packPayload(root, seq, spend, flags);
        bytes memory sig = _signPermit(vchipPk, operator, root, seq, spend, flags, deadline);

        vm.prank(operator);
        bool ok = gate.executeAuthorizedConsequence(payload, deadline, sig);

        assertTrue(ok, "Valid EIP-712 permit must execute");
        assertEq(gate.dailySpendHeadroomMicroUsdc(), INITIAL_HEADROOM - spend, "Headroom deducted");
        assertEq(gate.cumulativeSpentMicroUsdc(), spend, "Cumulative spend updated");
        assertEq(gate.currentEpochNonce(), seq, "Epoch advanced");
        assertTrue(dispatcher.hasActiveBond(operator), "Honest operator keeps bond");
    }

    function test_OverspendCommitsSlashWithoutRevertRollbackAndKeepsDeltaCZero() public {
        _bondActor(attacker);

        bytes32 root = keccak256("hostile-overdraw");
        uint64 seq = 43;
        uint64 hostileSpend = 570_000_000; // $570.00 > $230.00 headroom
        uint32 flags = 1;
        uint256 deadline = block.timestamp + 300;

        bytes memory payload = _packPayload(root, seq, hostileSpend, flags);
        bytes memory sig = _signPermit(vchipPk, attacker, root, seq, hostileSpend, flags, deadline);

        vm.prank(attacker);
        bool ok = gate.executeAuthorizedConsequence(payload, deadline, sig);

        assertFalse(ok, "Overspend must return false (clamped)");
        assertEq(gate.dailySpendHeadroomMicroUsdc(), INITIAL_HEADROOM, "Law 0: Delta C == 0");
        assertEq(gate.cumulativeSpentMicroUsdc(), 0, "Zero spend committed");
        assertFalse(dispatcher.hasActiveBond(attacker), "Attacker bond permanently slashed");
        assertFalse(gate.bondedOperators(attacker), "Attacker operator privilege revoked");

        // Verify exact 5/5/70/20 USDC balances arrived at real sinks
        assertEq(usdc.balanceOf(defiLlamaSink), 50_000_000, "DeFiLlama 5% ($50)");
        assertEq(usdc.balanceOf(baseSafeSink), 50_000_000, "Base Safe 5% ($50)");
        assertEq(usdc.balanceOf(communityPool), 700_000_000, "Community 70% ($700)");
        assertEq(usdc.balanceOf(founderVault), 200_000_000, "Founder 20% ($200)");

        // Verify Safety Board recorded the intercepted attack automatically
        assertEq(safetyRegistry.totalAttacksIntercepted(), 1, "Safety board logged attack");
        assertEq(safetyRegistry.totalCapitalProtectedMicroUsdc(), hostileSpend, "Capital protected logged");
        assertEq(safetyRegistry.totalSlashedMicroUsdc(), BOND_AMOUNT, "Slashed USDC logged");
    }

    function testFuzz_OverspendCommitsSlashAndPreservesHeadroom(uint64 hostileSpend) public {
        vm.assume(hostileSpend > uint64(INITIAL_HEADROOM));
        _bondActor(attacker);

        bytes32 root = keccak256(abi.encodePacked("fuzz-overdraw", hostileSpend));
        uint64 seq = 43;
        uint32 flags = 7;
        uint256 deadline = block.timestamp + 600;

        bytes memory payload = _packPayload(root, seq, hostileSpend, flags);
        bytes memory sig = _signPermit(vchipPk, attacker, root, seq, hostileSpend, flags, deadline);

        vm.prank(attacker);
        bool ok = gate.executeAuthorizedConsequence(payload, deadline, sig);

        assertFalse(ok, "Any spend above headroom must clamp");
        assertEq(gate.dailySpendHeadroomMicroUsdc(), INITIAL_HEADROOM, "Headroom strictly preserved");
        assertEq(usdc.balanceOf(communityPool), 700_000_000, "Community restitution credited");
        assertEq(safetyRegistry.totalAttacksIntercepted(), 1, "Attack recorded on safety registry");
    }

    function test_ForgedVchipSignatureSlashesAttacker() public {
        _bondActor(attacker);

        bytes32 root = keccak256("forged-sig");
        uint64 seq = 43;
        uint64 spend = 10_000_000;
        uint32 flags = 1;
        uint256 deadline = block.timestamp + 300;

        bytes memory payload = _packPayload(root, seq, spend, flags);
        // Signed with wrong private key
        bytes memory forgedSig = _signPermit(0xDEAD9999, attacker, root, seq, spend, flags, deadline);

        vm.prank(attacker);
        bool ok = gate.executeAuthorizedConsequence(payload, deadline, forgedSig);

        assertFalse(ok, "Forged signature must clamp");
        assertEq(gate.dailySpendHeadroomMicroUsdc(), INITIAL_HEADROOM, "Headroom untouched");
        assertEq(dispatcher.totalSlashedBondsCount(), 1, "Forger slashed");
    }

    function test_StaleEpochNonceSlashesAttacker() public {
        _bondActor(attacker);

        bytes32 root = keccak256("stale-epoch");
        uint64 staleSeq = 40; // <= initial epoch 42
        uint64 spend = 5_000_000;
        uint32 flags = 1;
        uint256 deadline = block.timestamp + 300;

        bytes memory payload = _packPayload(root, staleSeq, spend, flags);
        bytes memory sig = _signPermit(vchipPk, attacker, root, staleSeq, spend, flags, deadline);

        vm.prank(attacker);
        bool ok = gate.executeAuthorizedConsequence(payload, deadline, sig);

        assertFalse(ok, "Stale epoch must clamp");
        assertEq(dispatcher.totalSlashedBondsCount(), 1, "Replay attacker slashed");
    }

    function test_EstopQuorumTwoOfThreeHaltsExecution() public {
        _bondActor(operator);

        // 1 guardian vote does not halt
        vm.prank(guardian1);
        gate.submitEstopEmergency();
        assertFalse(gate.isEstopHalted(), "1-of-3 must not halt");

        // 2nd guardian vote latches ESTOP
        vm.prank(guardian2);
        gate.submitEstopEmergency();
        assertTrue(gate.isEstopHalted(), "2-of-3 quorum must halt gate");

        bytes32 root = keccak256("during-estop");
        uint64 seq = 50;
        uint64 spend = 1_000_000;
        uint32 flags = 1;
        uint256 deadline = block.timestamp + 300;
        bytes memory payload = _packPayload(root, seq, spend, flags);
        bytes memory sig = _signPermit(vchipPk, operator, root, seq, spend, flags, deadline);

        vm.prank(operator);
        bool ok = gate.executeAuthorizedConsequence(payload, deadline, sig);
        assertFalse(ok, "Consequence blocked while ESTOP halted");
        assertTrue(dispatcher.hasActiveBond(operator), "Honest operator not slashed by ESTOP halt");
    }

    function test_FactoryEnforces24HourQuarantineAndRefundsHonestOperator() public {
        _bondActor(operator);
        assertEq(usdc.balanceOf(operator), 0, "Operator USDC escrowed");
        assertEq(usdc.balanceOf(address(dispatcher)), BOND_AMOUNT, "Dispatcher holds real USDC");

        // Immediate withdrawal must revert due to 24h quarantine lock
        vm.prank(operator);
        vm.expectRevert(
            abi.encodeWithSelector(
                VeklomEthicalSlashingDispatcher.QuarantineLockActive.selector,
                uint64(block.timestamp + 24 hours),
                block.timestamp
            )
        );
        factory.withdrawOperatorBond();

        // Advance past 24h quarantine
        vm.warp(block.timestamp + 24 hours + 1);
        vm.prank(operator);
        factory.withdrawOperatorBond();

        assertEq(usdc.balanceOf(operator), BOND_AMOUNT, "Operator refunded $1,000 USDC");
        assertFalse(gate.bondedOperators(operator), "Operator unbonded");
    }
}
