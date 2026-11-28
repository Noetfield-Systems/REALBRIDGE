import {neon} from "@neondatabase/serverless";
import {community} from "../api/community.js";
import {genesisAuth} from "../api/genesis-auth.js";
import {genesisConversion} from "../api/genesis-conversion.js";
import {capitalRoom} from "../api/capital-room.js";
import {p0Inquiry} from "../api/p0-inquiry.js";
import {commercialInquiries} from "../api/commercial-inquiries.js";
import {invokeJsonHandler} from "./fetch-json-adapter.js";
const routes=new Map([["/api/community",community],["/api/genesis-auth",genesisAuth],["/api/genesis-conversion",genesisConversion],["/api/capital-room",capitalRoom],["/api/p0-inquiry",p0Inquiry],["/api/commercial-inquiries",commercialInquiries]]);
export async function genesisRoute(req,env){const handler=routes.get(new URL(req.url).pathname);return handler?invokeJsonHandler(req,env,handler):null;}
export async function pruneGenesisAuth(env){if(!env.REALBRIDGE_INTAKE_DATABASE_URL)return;const sql=neon(env.REALBRIDGE_INTAKE_DATABASE_URL);await sql.transaction([sql`DELETE FROM rb_genesis_auth_rate WHERE expires_at<now()`,sql`DELETE FROM rb_genesis_login_codes WHERE expires_at<now()-interval '1 day'`]);}
