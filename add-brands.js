#!/usr/bin/env node
// Bulk-add brands to brands.txt: merges, dedupes (case-insensitive), and
// re-sorts to match the file's existing order (String#localeCompare).
//
// Usage:
//   node add-brands.js "Brand One" "Brand Two"
//   node add-brands.js --file new-brands.txt   (one brand per line)

const fs = require("node:fs");
const path = require("node:path");

const BRANDS_PATH = path.join(__dirname, "brands.txt");

function readArgBrands(argv) {
	const fileFlagIndex = argv.findIndex(
		(arg) => arg === "--file" || arg === "-f",
	);

	if (fileFlagIndex === -1) {
		return argv;
	}

	const filePath = argv[fileFlagIndex + 1];
	if (!filePath) {
		throw new Error("--file requires a path argument.");
	}

	const fileBrands = fs.readFileSync(filePath, "utf8").split(/\r\n|\r|\n/);

	const remainingArgs = argv.filter(
		(_, i) => i !== fileFlagIndex && i !== fileFlagIndex + 1,
	);

	return [...remainingArgs, ...fileBrands];
}

function loadExistingBrands() {
	if (!fs.existsSync(BRANDS_PATH)) {
		return [];
	}

	return fs
		.readFileSync(BRANDS_PATH, "utf8")
		.split(/\r\n|\r|\n/)
		.map((line) => line.trim())
		.filter(Boolean);
}

function mergeBrands(existing, additions) {
	const seen = new Map();

	for (const brand of existing) {
		seen.set(brand.toLowerCase(), brand);
	}

	const added = [];
	const skipped = [];

	for (const raw of additions) {
		const brand = raw.trim();
		if (!brand) {
			continue;
		}

		const key = brand.toLowerCase();
		if (seen.has(key)) {
			skipped.push({ brand, existingAs: seen.get(key) });
			continue;
		}

		seen.set(key, brand);
		added.push(brand);
	}

	const merged = [...seen.values()].sort((a, b) => a.localeCompare(b));

	return { merged, added, skipped };
}

function main() {
	const argv = process.argv.slice(2);
	const additions = readArgBrands(argv);

	if (!additions.some((entry) => entry.trim())) {
		console.error(
			'Usage: node add-brands.js "Brand One" "Brand Two"\n       node add-brands.js --file new-brands.txt',
		);
		process.exitCode = 1;
		return;
	}

	const existing = loadExistingBrands();
	const { merged, added, skipped } = mergeBrands(existing, additions);

	fs.writeFileSync(BRANDS_PATH, `${merged.join("\n")}\n`, "utf8");

	if (added.length) {
		console.log(`Added ${added.length} brand(s):`);
		for (const brand of added) {
			console.log(`  + ${brand}`);
		}
	}

	if (skipped.length) {
		console.log(`Skipped ${skipped.length} duplicate(s):`);
		for (const { brand, existingAs } of skipped) {
			console.log(`  = ${brand} (already listed as "${existingAs}")`);
		}
	}

	console.log(`brands.txt now has ${merged.length} entries.`);
}

main();
