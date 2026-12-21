/** Exercise the actual adapter; mimic PostgreSQL's missing-owner rejection. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { SupabasePersistenceAdapter } from "@/lib/adapters/supabaseAdapter";
import { emptyStoreState } from "@/lib/ux/backup";
import { makeAction } from "@/lib/actions/action";

export async function runGuardedOwnerSelfTests() {
  const results: {name:string;pass:boolean;detail:string}[] = [];
  const check = (name:string, pass:boolean) => results.push({name,pass,detail:pass?"ok":"failed"});
  let userId: string | null = "owner-A";
  const payloads: {target:string;payload: Record<string,unknown>[]}[] = [];
  let rpcCount = 0;
  const client = {
    auth: { getUser: async () => ({ data: { user: userId ? {id:userId} : null } }) },
    from: () => ({select: () => ({in: async () => ({data:[],error:null})})}),
    rpc: async (_name:string, args:{target:string;payload:Record<string,unknown>[]}) => {
      rpcCount++; payloads.push(args);
      // Missing user_id becomes NULL in jsonb_populate_record, not auth.uid().
      if (args.payload.some(r => r.user_id !== userId || !userId)) return {error:{message:"row-level security violation"},data:null};
      return {error:null,data:{accepted:args.payload.map(r=>r.id),stale:[]}};
    },
  } as unknown as SupabaseClient;
  const base = emptyStoreState();
  const state = emptyStoreState();
  const at = "2026-12-21T10:00:00Z";
  state.nextActions = [makeAction({title:"Synthetic action"},{order:0,at})];
  state.notes = [{id:"synthetic-note",body:"Synthetic note",tags:[],linkedEntityRefs:[],createdAt:at,updatedAt:at}];
  const adapter = new SupabasePersistenceAdapter(client);
  const report = await adapter.saveStateByDomain(state,new Set(["nextActions","notes"]),base);
  check("new actions and notes pass owner-enforcing transport", report.failed.length === 0 && report.succeeded.length === 2);
  check("both guarded domains carry authenticated owner", payloads.length === 2 && payloads.every(p=>p.payload.every(r=>r.user_id==="owner-A")));
  check("initial version remains one", payloads.every(p=>p.payload.every(r=>r.sync_version===1)));
  check("domain objects never acquire server ownership fields", !("user_id" in state.nextActions[0]) && !("user_id" in state.notes[0]));
  userId = "owner-B";
  await new SupabasePersistenceAdapter(client).saveStateByDomain(state,new Set(["nextActions"]),base);
  check("owner is read fresh for a different session", payloads.at(-1)?.payload[0].user_id === "owner-B");
  userId = null; const before = rpcCount;
  const refused = await adapter.saveStateByDomain(state,new Set(["nextActions"]),base);
  check("signed-out guarded save is a reported failure", refused.failed.length === 1);
  check("signed-out save makes no write RPC", rpcCount === before);
  return {results,pass:results.every(r=>r.pass),total:results.length,passed:results.filter(r=>r.pass).length,failed:results.filter(r=>!r.pass).length,ms:0};
}
