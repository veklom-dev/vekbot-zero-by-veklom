// SPDX-License-Identifier: Apache-2.0
pragma solidity >=0.8.24 <0.10.0;

import "./VeklomTestHelpers.sol";
import "../src/VeklomSafetyRegistry.sol";

/**
 * @title VeklomSafetyRegistryTest
 * @notice Foundry tests for the on-chain "Construction-Site Zero-Loss Safety Board":
 *  - Strictly at most 1 daily attestation per UTC day
 *  - Authorized gate-only attack recording
 *  - Radical transparency: reportVerifiedLossIncident resets currentZeroLossStreakDays to 0
 */
contract VeklomSafetyRegistryTest is VeklomTestBase {
    VeklomSafetyRegistry internal registry;

    address internal owner = address(0xA11CE);
    address internal gate = address(0x5001);
    address internal attestor = address(0x5002);
    address internal outsider = address(0xBAD3);

    function setUp() public {
        vm.warp(1_700_000_000); // Day index = 19675
        registry = new VeklomSafetyRegistry(owner);
        vm.startPrank(owner);
        registry.setAuthorizedGate(gate, true);
        registry.setAuthorizedAttestor(attestor, true);
        vm.stopPrank();
    }

    function test_DailyZeroLossAttestationCapsOncePerUtcDay() public {
        bytes32 root1 = keccak256("rfc8785-day-1");
        bytes32 root2 = keccak256("rfc8785-day-2");

        vm.prank(attestor);
        registry.anchorDailyZeroLossAttestation(100, root1);
        assertEq(registry.currentZeroLossStreakDays(), 1, "Day 1 streak anchored");

        // Second anchor on same UTC day must revert
        uint64 sameDay = uint64(block.timestamp / 1 days);
        vm.prank(attestor);
        vm.expectRevert(
            abi.encodeWithSelector(VeklomSafetyRegistry.DayAlreadyAttested.selector, sameDay)
        );
        registry.anchorDailyZeroLossAttestation(101, root2);

        // Next UTC day succeeds
        vm.warp(block.timestamp + 1 days);
        vm.prank(attestor);
        registry.anchorDailyZeroLossAttestation(102, root2);
        assertEq(registry.currentZeroLossStreakDays(), 2, "Day 2 streak anchored");
        assertEq(registry.longestZeroLossStreakDays(), 2, "Longest streak tracked");
    }

    function test_ReportVerifiedLossIncidentResetsStreakToZero() public {
        vm.prank(attestor);
        registry.anchorDailyZeroLossAttestation(100, keccak256("day-1"));
        vm.warp(block.timestamp + 1 days);
        vm.prank(attestor);
        registry.anchorDailyZeroLossAttestation(101, keccak256("day-2"));
        assertEq(registry.currentZeroLossStreakDays(), 2, "Pre-incident streak is 2");

        vm.prank(owner);
        registry.reportVerifiedLossIncident(keccak256("public-postmortem-001"), 5_000_000);

        assertEq(registry.currentZeroLossStreakDays(), 0, "Streak must reset to 0 on real loss");
        assertEq(registry.longestZeroLossStreakDays(), 2, "Historical longest streak preserved");
        assertEq(registry.totalConfirmedLossMicroUsdc(), 5_000_000, "Confirmed loss recorded publicly");
        assertEq(registry.totalIncidentsReported(), 1, "Incident count incremented");
    }

    function test_UnauthorizedGateCannotInflateAttackCounter() public {
        vm.prank(outsider);
        vm.expectRevert(
            abi.encodeWithSelector(VeklomSafetyRegistry.UnauthorizedGate.selector, outsider)
        );
        registry.recordInterceptedAttack(outsider, keccak256("FAKE"), 999_000_000, 0);
    }

    function testFuzz_AuthorizedGateAccumulatesProtectedCapital(uint64 protectedUsdc) public {
        vm.assume(protectedUsdc > 0);
        vm.prank(gate);
        registry.recordInterceptedAttack(outsider, keccak256("OVERDRAW"), protectedUsdc, 1_000_000_000);

        assertEq(registry.totalAttacksIntercepted(), 1, "1 attack intercepted");
        assertEq(registry.totalCapitalProtectedMicroUsdc(), protectedUsdc, "Protected capital exact");
        assertEq(registry.totalSlashedMicroUsdc(), 1_000_000_000, "Slashed bond exact");
    }
}
