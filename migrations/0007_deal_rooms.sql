CREATE TABLE deal_rooms(id TEXT PRIMARY KEY,offer_id TEXT NOT NULL REFERENCES offers(id),created_at TEXT NOT NULL,closed_at TEXT);
CREATE TABLE deal_members(room_id TEXT NOT NULL REFERENCES deal_rooms(id),principal_id TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('issuer','investor','advisor')),revoked_at TEXT,PRIMARY KEY(room_id,principal_id));
CREATE TABLE deal_entries(id TEXT PRIMARY KEY,room_id TEXT NOT NULL REFERENCES deal_rooms(id),actor_id TEXT NOT NULL,request_id TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('question','response','proposal','withdrawal','document_reference')),body TEXT NOT NULL,parent_id TEXT REFERENCES deal_entries(id),created_at TEXT NOT NULL,UNIQUE(room_id,actor_id,request_id));
CREATE INDEX deal_entries_room ON deal_entries(room_id,created_at,id);
CREATE INDEX deal_members_principal ON deal_members(principal_id,revoked_at);
