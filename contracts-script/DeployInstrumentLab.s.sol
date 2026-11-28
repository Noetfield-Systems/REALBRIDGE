// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import {BusinessInstrumentLab} from "../contracts/BusinessInstrumentLab.sol";
interface VmInstrumentDeploy {function envUint(string calldata) external returns(uint256);function startBroadcast(uint256) external;function stopBroadcast() external;}
contract DeployInstrumentLab {
 VmInstrumentDeploy constant vm=VmInstrumentDeploy(address(uint160(uint256(keccak256("hevm cheat code")))));
 function run() external returns(BusinessInstrumentLab lab){
  require(block.chainid==84532,"BASE_SEPOLIA_ONLY");
  vm.startBroadcast(vm.envUint("TESTNET_DEPLOYER_KEY"));
  lab=new BusinessInstrumentLab();
  vm.stopBroadcast();
 }
}
