// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import {BusinessInstrumentLab} from "../contracts/BusinessInstrumentLab.sol";
import {SandboxMockUSD} from "../contracts/SandboxBusinessMarket.sol";
interface VmInstrument {function chainId(uint256) external;}
contract LabBuyer {
 function claim(SandboxMockUSD c) external {c.claim();}
 function approve(SandboxMockUSD c,address market,uint256 amount) external {c.approve(market,amount);}
 function buy(BusinessInstrumentLab m,bytes32 instrument,bytes32 terms,bytes32 order,uint128 units,uint256 max,uint64 expiry) external {m.buy(instrument,terms,order,units,max,expiry);}
 function create(BusinessInstrumentLab m) external {m.create(bytes32("other"),bytes32("terms"),address(this),1,1);}
}
contract BusinessInstrumentLabTest {
 VmInstrument constant vm=VmInstrument(address(uint160(uint256(keccak256("hevm cheat code")))));
 BusinessInstrumentLab lab; SandboxMockUSD c; LabBuyer buyer;
 bytes32 a; bytes32 b; bytes32 constant terms=keccak256("fictional terms v1");
 address constant issuerA=address(0xA1); address constant issuerB=address(0xB1);
 function setUp() public {lab=new BusinessInstrumentLab();c=lab.credit();buyer=new LabBuyer();buyer.claim(c);buyer.approve(c,address(lab),1000e6);a=lab.create(bytes32("business-a"),terms,issuerA,10e6,20);b=lab.create(bytes32("business-b"),terms,issuerB,20e6,10);}
 function testIsolatedBusinessBalancesAndMockSettlement() public {
  buyer.buy(lab,a,terms,bytes32("order-a"),3,30e6,type(uint64).max);
  buyer.buy(lab,b,terms,bytes32("order-b"),2,40e6,type(uint64).max);
  require(lab.balanceOf(a,address(buyer))==3&&lab.balanceOf(b,address(buyer))==2,"ISOLATION");
  require(c.balanceOf(issuerA)==30e6&&c.balanceOf(issuerB)==40e6&&c.balanceOf(address(buyer))==930e6,"MOCK_RECONCILIATION");
 }
 function testReplayAndCapAndTermsAndPrice() public {
  buyer.buy(lab,a,terms,bytes32("one"),2,20e6,type(uint64).max);
  try buyer.buy(lab,b,terms,bytes32("one"),1,20e6,type(uint64).max){revert("replay");}catch{}
  try buyer.buy(lab,a,terms,bytes32("cap"),19,190e6,type(uint64).max){revert("cap");}catch{}
  try buyer.buy(lab,a,bytes32("different"),bytes32("terms"),1,10e6,type(uint64).max){revert("terms");}catch{}
  try buyer.buy(lab,a,terms,bytes32("price"),1,9e6,type(uint64).max){revert("price");}catch{}
  require(lab.balanceOf(a,address(buyer))==2&&c.balanceOf(issuerA)==20e6,"UNCHANGED");
 }
 function testCloseAndAuthorization() public {
  try buyer.create(lab){revert("unauthorized");}catch{}
  lab.close(a);
  try buyer.buy(lab,a,terms,bytes32("closed"),1,10e6,type(uint64).max){revert("closed");}catch{}
  buyer.buy(lab,b,terms,bytes32("open"),1,20e6,type(uint64).max);
  require(lab.balanceOf(b,address(buyer))==1,"OTHER_OPEN");
 }
 function testMainnetDenied() public {vm.chainId(1);try new BusinessInstrumentLab() returns(BusinessInstrumentLab created){revert("mainnet");}catch{}vm.chainId(31337);}
}
