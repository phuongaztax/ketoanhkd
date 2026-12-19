import { getDb } from "./index";
import { seedDatabase } from "./seed";

getDb().then(seedDatabase).then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
