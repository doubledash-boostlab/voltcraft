// Membuat file Excel dari data yang diambil lewat konektor. Pakai: node laporan.mjs data.json hasil.xlsx
// data.json: {"items":[], "quotes":[], "orders":[], "tasks":[], "moves":[], "warehouses":["UTAMA"], "today":"YYYY-MM-DD"}
import { readFileSync, writeFileSync } from 'node:fs';
import { findingSheets, dataSheets } from './domain/analysis.js';
import { workbook } from './xlsx.js';

const [input, output = 'wirely-laporan.xlsx'] = process.argv.slice(2);
const raw = JSON.parse(readFileSync(input, 'utf8'));
const data = { items: [], quotes: [], orders: [], tasks: [], moves: [], warehouses: [], today: new Date().toISOString().slice(0, 10), ...raw };
writeFileSync(output, workbook([...findingSheets(data), ...dataSheets(data)]));
console.log(`Dibuat: ${output}`);
