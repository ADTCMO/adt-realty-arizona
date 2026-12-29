import type { NextRequest } from "next/server";
import { renderFullAce } from "../../../../lib/ace-full/public-pages";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(req:NextRequest){return renderFullAce(req,true)}
