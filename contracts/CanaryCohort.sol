// SPDX-License-Identifier: GPL-3.0-only
pragma solidity 0.8.30;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {SemaphoreVerifier} from "@semaphore-protocol/contracts/base/SemaphoreVerifier.sol";

/// A single-purpose credential holder. No arbitrary calls, withdrawals or administrator.
/// The only right represented by this seat is to authenticate a reporting credential.
contract CanarySeat {
    uint256 public controller;
    SemaphoreVerifier public verifier;

    constructor(uint256 member, SemaphoreVerifier checker) {
        controller = member;
        verifier = checker;
    }

    function controls(uint256 message, uint256 scope, uint256 nullifier, uint256[8] memory p)
        external view returns (bool)
    {
        return verifier.verifyProof(
            [p[0], p[1]], [[p[2], p[3]], [p[4], p[5]]], [p[6], p[7]],
            [controller, nullifier, _hash(message), _hash(scope)], 5
        );
    }

    function _hash(uint256 x) private pure returns (uint256) {
        return uint256(keccak256(abi.encodePacked(x))) >> 8;
    }
}

interface IRegistryView {
    function openFourCore() external view returns (address);
}

/// Test credential for a review exercise scoped to a real third-party OpenFour fork.
/// This is not the underlying launch token. It has no market or redemption function.
contract CanaryCohort is ERC20 {
    address public constant registry = 0xC7603FD7E6bE13c727063a515651981c69a0befa;
    address public constant core = 0xB969FcaE60ff652Dd59A014a89B16053D619e4ba;
    address public constant referenceToken = 0x54cFa364f251c062cd018216Ba26fa99b5868bEE;
    uint256 public constant preset = 1795700948232;
    bytes32 public round;
    CanarySeat[] public seats;
    SemaphoreVerifier public verifier;
    struct Entry { uint256 member; uint256 nullifier; uint256[8] points; }

    error BadNetwork();
    error BadLaunch();
    error BadRoster();
    error BadProof();
    error Locked();

    constructor(bytes32 roundId, Entry[] memory entries) ERC20("Canary Watch - Test Only", "WATCH") {
        if (block.chainid != 97) revert BadNetwork();
        if (entries.length < 5 || entries.length > 8 || roundId == bytes32(0)) revert BadRoster();
        if (IRegistryView(registry).openFourCore() != core) revert BadLaunch();
        // OpenFour Core.tokens returns a flat tuple. Its first four fields are static.
        (bool ok, bytes memory cfg) = core.staticcall(abi.encodeWithSignature("tokens(address)", referenceToken));
        if (!ok || cfg.length < 128) revert BadLaunch();
        (, , uint256 presetId, address token) = abi.decode(cfg, (uint32, address, uint256, address));
        if (presetId != preset || token != referenceToken) revert BadLaunch();
        round = roundId;
        verifier = new SemaphoreVerifier();
        uint256 scope = uint256(keccak256(abi.encode("Canary WATCH v1", block.chainid, core, token, roundId)));
        uint256 previous;
        for (uint256 i; i < entries.length; ++i) {
            Entry memory e = entries[i];
            if (e.member <= previous) revert BadRoster();
            previous = e.member;
            CanarySeat seat = new CanarySeat(e.member, verifier);
            uint256 message = uint256(keccak256(abi.encode("Enroll WATCH", scope, e.member)));
            if (!seat.controls(message, scope, e.nullifier, e.points)) revert BadProof();
            seats.push(seat);
            _mint(address(seat), 1);
        }
    }

    function snapshot() external view returns (
        bytes32 id, address checker, address[] memory accounts,
        uint256[] memory members, uint256[] memory balances
    ) {
        accounts = new address[](seats.length);
        members = new uint256[](seats.length);
        balances = new uint256[](seats.length);
        for (uint256 i; i < seats.length; ++i) {
            accounts[i] = address(seats[i]);
            members[i] = seats[i].controller();
            balances[i] = balanceOf(accounts[i]);
        }
        return (round, address(verifier), accounts, members, balances);
    }

    function decimals() public pure override returns (uint8) { return 0; }
    function transfer(address, uint256) public pure override returns (bool) { revert Locked(); }
    function approve(address, uint256) public pure override returns (bool) { revert Locked(); }
    function transferFrom(address, address, uint256) public pure override returns (bool) { revert Locked(); }
}
