// SPDX-License-Identifier: Apache-2.0
pragma solidity >=0.8.24 <0.10.0;

import "./VeklomTestHelpers.sol";
import "../src/VeklomSlashingGate.sol";

/**
 * @title VeklomSlashingGateTest
 * @notice Foundry tests verifying every critical fix on VeklomSlashingGate:
 *  - onlyOwner protection on setTrustedEntity (no self-whitelisting backdoor)
 *  - Real 6-decimal micro-USDC headroom ($357.90 = 357_900_000)
 *  - Real EIP-712 vchipSignature check
 *  - Non-reverting commit-slash transferring $1,000 USDC via unified 5/5/70/20 split
 */
contract VeklomSlashingGateTest is VeklomTestBase {
    MockUSDC internal usdc;
    VeklomSlashingGate internal slashingGate;

    address internal owner = address(0xA11CE);
    uint256 internal validatorPk = 0xCAFE5678;
    address internal validator;

    address internal defiLlamaSink = address(0x1111);
    address internal baseSafeSink = address(0x2222);
    address internal restitutionPool = address(0x3333);
    address internal protocolTreasury = address(0x4444);

    address internal attacker = address(0xBAD2);
    uint256 internal constant HEADROOM_357_90 = 357_900_000; // $357.90 USDC
    uint256 internal constant BOND = 1_000_000_000; // $1,000.00 USDC

    function setUp() public {
        vm.warp(1_700_000_000);
        validator = vm.addr(validatorPk);
        usdc = new MockUSDC();
        slashingGate = new VeklomSlashingGate(
            owner,
            42,
            HEADROOM_357_90,
            validator,
            address(usdc),
            defiLlamaSink,
            baseSafeSink,
            restitutionPool,
            protocolTreasury
        );
    }

    function _sign(
        uint256 pk,
        address actor,
        bytes32 merkleRoot,
        uint64 cr4Sequence,
        uint64 spendAmount
    ) internal view returns (bytes memory) {
        bytes32 digest = slashingGate.computeDigest(actor, merkleRoot, cr4Sequence, spendAmount);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, digest);
        return abi.encodePacked(r, s, v);
    }

    function test_UnauthorizedCallerCannotWhitelistSelf() public {
        vm.prank(attacker);
        vm.expectRevert(
            abi.encodeWithSelector(Ownable2StepBase.OwnableUnauthorizedAccount.selector, attacker)
        );
        slashingGate.setTrustedEntity(attacker, true);
    }

    function test_HeadroomUsesExactSixDecimalMicroUsdcAndSlashesOnOverdraw() public {
        usdc.mint(attacker, BOND);
        vm.startPrank(attacker);
        usdc.approve(address(slashingGate), BOND);
        slashingGate.depositSecurityBond();
        vm.stopPrank();

        bytes32 root = keccak256("overdraw-358");
        uint64 seq = 43;
        uint64 hostileSpend = 358_000_000; // $358.00 > $357.90 headroom
        bytes memory payload = abi.encodePacked(root, seq, hostileSpend, uint32(1));
        bytes memory sig = _sign(validatorPk, attacker, root, seq, hostileSpend);

        vm.prank(attacker);
        bool ok = slashingGate.verifyAndExecute(payload, sig);

        assertFalse(ok, "Overdraw must return false without rolling back slash");
        assertEq(slashingGate.dailyHeadroomMicroUsdc(), HEADROOM_357_90, "Headroom untouched");
        assertEq(usdc.balanceOf(defiLlamaSink), 50_000_000, "DeFiLlama 5%");
        assertEq(usdc.balanceOf(baseSafeSink), 50_000_000, "Base Safe 5%");
        assertEq(usdc.balanceOf(restitutionPool), 700_000_000, "Restitution 70%");
        assertEq(usdc.balanceOf(protocolTreasury), 200_000_000, "Treasury 20%");
    }

    function test_ForgedSignatureSlashesUntrustedBot() public {
        usdc.mint(attacker, BOND);
        vm.startPrank(attacker);
        usdc.approve(address(slashingGate), BOND);
        slashingGate.depositSecurityBond();
        vm.stopPrank();

        bytes32 root = keccak256("bad-sig");
        uint64 seq = 43;
        uint64 spend = 10_000_000; // $10.00 (within cap, but forged sig)
        bytes memory payload = abi.encodePacked(root, seq, spend, uint32(1));
        bytes memory badSig = _sign(0xDEAD1234, attacker, root, seq, spend);

        vm.prank(attacker);
        bool ok = slashingGate.verifyAndExecute(payload, badSig);

        assertFalse(ok, "Forged signature must clamp and slash");
        assertEq(usdc.balanceOf(restitutionPool), 700_000_000, "Slash distributed permanently");
    }
}
