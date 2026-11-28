// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import {SandboxMockUSD} from "./SandboxBusinessMarket.sol";

/// @notice Testnet-only units. No legal title, redemption, transfer or actual funds.
contract BusinessInstrumentLab {
    uint256 public constant sandboxMarker=0x5242494e535452554d454e54;
    SandboxMockUSD public immutable credit;
    address public immutable operator;
    struct Instrument {
        bytes32 businessId;
        bytes32 termsHash;
        address mockIssuer;
        uint128 unitPrice;
        uint128 cap;
        uint128 allocated;
        bool open;
    }
    mapping(bytes32=>Instrument) public instruments;
    mapping(bytes32=>mapping(address=>uint256)) public balanceOf;
    mapping(address=>mapping(bytes32=>bool)) public usedOrder;
    event InstrumentCreated(bytes32 indexed instrumentId,bytes32 indexed businessId,bytes32 termsHash,address mockIssuer,uint128 unitPrice,uint128 cap);
    event InstrumentClosed(bytes32 indexed instrumentId);
    event MockSettlement(bytes32 indexed instrumentId,address indexed buyer,bytes32 indexed orderId,bytes32 termsHash,uint256 mockAmount,uint256 units,address mockIssuer);
    constructor(){
        require(block.chainid==84532||block.chainid==31337,"TESTNET_ONLY");
        operator=msg.sender;
        credit=new SandboxMockUSD();
    }
    function create(bytes32 businessId,bytes32 termsHash,address mockIssuer,uint128 unitPrice,uint128 cap) external returns(bytes32 instrumentId){
        require(msg.sender==operator,"OPERATOR_ONLY");
        require(businessId!=0&&termsHash!=0&&mockIssuer!=address(0)&&unitPrice>0&&cap>0,"INVALID_TERMS");
        instrumentId=keccak256(abi.encode(businessId,termsHash));
        require(instruments[instrumentId].businessId==0,"ALREADY_EXISTS");
        instruments[instrumentId]=Instrument(businessId,termsHash,mockIssuer,unitPrice,cap,0,true);
        emit InstrumentCreated(instrumentId,businessId,termsHash,mockIssuer,unitPrice,cap);
    }
    function close(bytes32 instrumentId) external {
        require(msg.sender==operator,"OPERATOR_ONLY");
        require(instruments[instrumentId].open,"NOT_OPEN");
        instruments[instrumentId].open=false;
        emit InstrumentClosed(instrumentId);
    }
    function buy(bytes32 instrumentId,bytes32 expectedTerms,bytes32 orderId,uint128 units,uint256 maxMockAmount,uint64 deadline) external {
        Instrument storage i=instruments[instrumentId];
        require(i.open&&i.termsHash==expectedTerms,"TERMS_OR_STATE");
        require(block.timestamp<=deadline&&orderId!=0&&!usedOrder[msg.sender][orderId],"EXPIRED_OR_REPLAY");
        require(units>0&&units<=i.cap-i.allocated,"CAP_OR_UNITS");
        require(msg.sender!=i.mockIssuer,"SELF_PURCHASE");
        uint256 amount=uint256(units)*uint256(i.unitPrice);
        require(amount<=maxMockAmount,"PRICE_LIMIT");
        usedOrder[msg.sender][orderId]=true;
        i.allocated+=units;
        balanceOf[instrumentId][msg.sender]+=units;
        require(credit.transferFrom(msg.sender,i.mockIssuer,amount),"MOCK_TRANSFER");
        emit MockSettlement(instrumentId,msg.sender,orderId,i.termsHash,amount,units,i.mockIssuer);
    }
}
