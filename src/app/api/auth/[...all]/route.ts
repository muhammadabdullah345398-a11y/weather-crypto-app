import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";
export const runtime="nodejs";
async function handle(request:Request){try{const handlers=toNextJsHandler(getAuth());return request.method==="GET"?handlers.GET(request):handlers.POST(request);}catch{console.error(JSON.stringify({level:"error",event:"auth_request_failed",message:"Authentication service unavailable"}));return Response.json({error:"Authentication service unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});}}
export const GET=handle;
export const POST=handle;