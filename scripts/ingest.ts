import "dotenv/config";
import { ingestionHandler } from "../backend/functions/api";
console.log(await ingestionHandler());
