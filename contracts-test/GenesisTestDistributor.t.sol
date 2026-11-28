// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import "../contracts/GenesisTestDistributor.sol";
interface GenesisVm {function warp(uint256) external;function chainId(uint256) external;}
contract GenesisTestDistributorTest {
 GenesisVm constant vm=GenesisVm(address(uint160(uint256(keccak256("hevm cheat code")))));
 bytes32 constant C=bytes32(uint256(1));
 function testVestingAndReplay() public {
   vm.warp(100);bytes32 root=sha256(abi.encodePacked(C,address(this),uint256(100)));
   GenesisTestDistributor d=new GenesisTestDistributor(C,root,100,100,120,200);
   bytes32[] memory proof=new bytes32[](0);
   try d.claim(100,proof){revert("premature");}catch{}
   vm.warp(150);d.claim(100,proof);require(d.balanceOf(address(this))==50,"half");
   try d.claim(100,proof){revert("replay");}catch{}
   vm.warp(200);d.claim(100,proof);require(d.totalClaimed()==100,"full");
   try d.claim(101,proof){revert("wrong allocation");}catch{}
 }
 function testWrongProofAndMainnet() public {
   bytes32 root=sha256(abi.encodePacked(C,address(this),uint256(100)));
   GenesisTestDistributor d=new GenesisTestDistributor(C,root,100,100,100,200);
   bytes32[] memory proof=new bytes32[](0);require(!d.valid(address(1),100,proof),"wrong wallet");
   vm.chainId(1);try new GenesisTestDistributor(C,root,100,100,100,200) returns(GenesisTestDistributor other){revert("mainnet");}catch{}vm.chainId(31337);
 }
}
