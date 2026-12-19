// Jalankan web tanpa Claude/Codex: npm run web
import { backend } from '../server/backend.mjs';
const b = await backend();
console.log(`VoltCraft (${b.mode}), buka link ini: ${b.url}`);
