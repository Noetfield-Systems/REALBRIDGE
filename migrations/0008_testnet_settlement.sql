CREATE TABLE lab_orders(
 id TEXT PRIMARY KEY, offer_id TEXT NOT NULL REFERENCES offers(id), market TEXT NOT NULL, instrument_id TEXT NOT NULL, terms_hash TEXT NOT NULL, order_id TEXT NOT NULL, buyer TEXT NOT NULL, mock_issuer TEXT NOT NULL, units TEXT NOT NULL, unit_price TEXT NOT NULL, created_at TEXT NOT NULL,
 UNIQUE(market,buyer,order_id));
CREATE TABLE lab_settlements(
 order_ref TEXT PRIMARY KEY REFERENCES lab_orders(id), tx_hash TEXT NOT NULL, log_index INTEGER NOT NULL, block_hash TEXT NOT NULL, block_number INTEGER NOT NULL, mock_amount TEXT NOT NULL, units TEXT NOT NULL, verified_at TEXT NOT NULL,
 UNIQUE(tx_hash,log_index));
CREATE INDEX lab_orders_offer ON lab_orders(offer_id,created_at);
CREATE INDEX lab_orders_buyer ON lab_orders(buyer,instrument_id);
