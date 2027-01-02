import { deflateSync } from "node:zlib";
import { hash } from "../../src/vec.ts";
import { paint } from "./geometry.ts";

function chunk(name: string, data: Buffer) {
	const bytes = Buffer.alloc(data.length + 12);
	bytes.writeUInt32BE(data.length);
	bytes.write(name, 4);
	data.copy(bytes, 8);
	let crc = 0xffffffff;
	for (const byte of bytes.subarray(4, -4)) {
		crc ^= byte;
		for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
	}
	bytes.writeUInt32BE(~crc >>> 0, bytes.length - 4);
	return bytes;
}

function png(width: number, height: number, pixel: (x: number, y: number) => number) {
	const header = Buffer.alloc(13);
	header.writeUInt32BE(width);
	header.writeUInt32BE(height, 4);
	header.set([8, 2], 8);
	const row = width * 3 + 1;
	const bytes = Buffer.alloc(row * height);
	for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) bytes.writeUIntBE(pixel(x, y), y * row + 1 + x * 3, 3);
	return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", header), chunk("IDAT", deflateSync(bytes)), chunk("IEND", Buffer.alloc(0))]);
}

const colours = Object.entries(paint);
export function surfaces(near: boolean) {
	const size = near ? 64 : 16;
	return png(size * 8, size * 8, (x, y) => {
		const tile = Math.floor(x / size) + 8 * Math.floor(y / size);
		const [key, hex] = colours[tile] ?? ["", paint.plaster];
		const u = ((x % size) + 0.5) / size;
		const v = ((y % size) + 0.5) / size;
		if (key === "glassDeck" || key === "glassSmoke") {
			const count = key === "glassDeck" ? 5 : 2;
			const pane = ((u - 0.1) * count) / 0.8;
			const edge = Math.abs(pane - Math.floor(pane) - 0.5);
			if (edge > 0.28) return 0xffefc9;
			if (edge > 0.21) return 0x214455;
			if (Math.abs(v - 0.5) < 0.04) return 0xe4eee0;
			return v < 0.5 ? 0x81bac0 : 0x467790;
		}
		if (key === "glass" || key === "glassLit") {
			if (Math.min(u, v, 1 - u, 1 - v) < 0.15) return 0x214455;
			if (Math.abs(u - 0.5) < 0.025 || Math.abs(v - 0.4) < 0.022) return 0xe4eee0;
			if (u + v < 0.7 || (u + v > 0.8 && u + v < 0.86)) return key === "glass" ? 0x81bac0 : 0xffe69b;
		}
		const noise = near ? Math.floor(hash(x, y) * 4) - 2 : 0;
		const shade = Math.round(3 * Math.cos(8 * u + v) + 2 * Math.sin(v * 12) + noise);
		const rgb = Number.parseInt(hex.slice(1), 16);
		const channel = (shift: number) => Math.max(0, Math.min(255, ((rgb >> shift) & 255) + shade));
		return channel(16) * 65536 + channel(8) * 256 + channel(0);
	});
}

const glyphs: Record<string, string> = {
	A: "0e11111f111111",
	B: "1e11111e11111e",
	C: "0f10101010100f",
	D: "1e11111111111e",
	E: "1f10101e10101f",
	F: "1f10101e101010",
	H: "1111111f111111",
	I: "1f04040404041f",
	K: "11121418141211",
	L: "1010101010101f",
	M: "111b1515111111",
	N: "11191915131311",
	O: "0e11111111110e",
	R: "1e11111e141211",
	S: "0f10100e01011e",
	T: "1f040404040404",
	U: "1111111111110e",
	V: "11111111110a04",
	Y: "11110a04040404",
};

const boards = [
	["TIDE", "BUNS", 0x12665a],
	["MOON", "REEL", 0x872848],
	["DAY", "MARKET", 0x1d7065],
	["SUN", "FUEL", 0xc83238],
	["KITE", "SCHOOL", 0x294b67],
	["DIVE", "IN", 0x245d81],
	["MINT", "CAFE", 0xa73746],
	["TIDE", "BOOKS", 0x48406c],
] as const;
export function signs(near: boolean) {
	const size = near ? 128 : 64;
	return png(size * 4, size * 2, (x, y) => {
		const [first, second, base] = boards[Math.floor(x / size) + 4 * Math.floor(y / size)] ?? boards[0];
		const u = ((x % size) + 0.5) / size;
		const v = ((y % size) + 0.5) / size;
		const edge = Math.min(u, v, 1 - u, 1 - v);
		if (edge < 0.035) return base;
		if (edge < 0.055) return 0xffc44d;
		const word = v < 0.5 ? first : second;
		const line = v < 0.5 ? v - 0.12 : v - 0.54;
		const w = (u - 0.5) * 44 + word.length * 3;
		const col = Math.floor(w) % 6;
		const row = Math.floor(line * 21);
		const letter = word[Math.floor(w / 6)];
		if (letter && row >= 0 && row < 7 && col < 5) {
			const bits = Number.parseInt(glyphs[letter].slice(row * 2, row * 2 + 2), 16);
			if (bits & (16 >> col)) return v < 0.5 ? 0xfff3cc : 0xffcd55;
		}
		if (Math.abs(v - 0.5) < 0.01 && Math.abs(u - 0.5) > 0.32) return 0xffcd55;
		return base;
	});
}
