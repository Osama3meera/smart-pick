import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const W = 1000;
const H = 1500;
const SITE = 'https://smart-pick.pages.dev';
const F = { impact: 'Impact', black: 'Segoe UI Black', ui: 'Segoe UI', serif: 'Georgia', hand: 'Segoe Print', mono: 'Consolas' };
const C = {
	navy: '#14213d',
	plum: '#2a1842',
	saffron: '#f6a623',
	deep: '#d2571a',
	cream: '#fbf4e6',
	sage: '#2f5d50',
	red: '#d62839',
	green: '#2e8b57',
	yellow: '#ffd60a',
	white: '#ffffff',
};

const esc = (s) =>
	String(s)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');

const cache = new Map();
async function w100(text, font, weight = 400, style = 'normal') {
	const key = [text, font, weight, style].join('|');
	if (cache.has(key)) return cache.get(key);
	const len = Math.max(400, text.length * 95 + 200);
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${len}" height="220"><rect width="100%" height="100%" fill="#fff"/><text x="20" y="160" font-family="${font}" font-weight="${weight}" font-style="${style}" font-size="100" fill="#000">${esc(text)}</text></svg>`;
	let width = 0;
	try {
		const { info } = await sharp(Buffer.from(svg)).trim({ threshold: 30 }).toBuffer({ resolveWithObject: true });
		width = info.width;
	} catch {
		width = 0;
	}
	cache.set(key, width);
	return width;
}

async function fit(lines, font, maxW, maxSize, weight = 400, style = 'normal') {
	let size = maxSize;
	for (const l of lines) {
		const w = await w100(l, font, weight, style);
		if (w) size = Math.min(size, Math.floor((maxW * 100) / w));
	}
	return size;
}

async function wrap(text, font, size, maxW, weight = 400, style = 'normal') {
	const words = text.split(' ');
	const out = [];
	let cur = '';
	for (const word of words) {
		const next = cur ? `${cur} ${word}` : word;
		if (cur && ((await w100(next, font, weight, style)) * size) / 100 > maxW) {
			out.push(cur);
			cur = word;
		} else cur = next;
	}
	if (cur) out.push(cur);
	return out;
}

function T(x, y, text, o = {}) {
	const { size = 40, font = F.ui, weight = 400, fill = '#000', anchor = 'start', style = 'normal', ls = 0, op = 1, extra = '' } = o;
	return `<text x="${x}" y="${y}" font-family="${font}" font-weight="${weight}" font-style="${style}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${ls}" opacity="${op}" ${extra}>${esc(text)}</text>`;
}

async function head(arr, { x = 500, y, maxW = 860, maxSize = 110, font = F.impact, weight = 400, fill, lh = 1.08, anchor = 'middle', style = 'normal', shadow = false }) {
	const size = await fit(arr, font, maxW, maxSize, weight, style);
	let svg = '';
	arr.forEach((l, i) => {
		const by = y + size * 0.8 + i * size * lh;
		if (shadow) svg += T(x + 4, by + 6, l, { size, font, weight, fill: '#000', anchor, style, op: 0.18 });
		svg += T(x, by, l, { size, font, weight, fill, anchor, style });
	});
	return { svg, bottom: y + size * 0.8 + (arr.length - 1) * size * lh + size * 0.22, size };
}

async function para(text, { x, y, maxW, size, font = F.ui, weight = 600, fill, lh = 1.3, anchor = 'start', style = 'normal' }) {
	const ls = await wrap(text, font, size, maxW, weight, style);
	const svg = ls.map((l, i) => T(x, y + size * 0.8 + i * size * lh, l, { size, font, weight, fill, anchor, style })).join('');
	return { svg, bottom: y + size * 0.8 + (ls.length - 1) * size * lh + size * 0.3, lines: ls.length };
}

async function pill(cx, y, text, { bg, fg, size = 40, font = F.black, h = 112, padX = 64, stroke = '' }) {
	const tw = ((await w100(text, font)) * size) / 100;
	const w = tw + padX * 2;
	return (
		shadowRect(cx - w / 2, y, w, h, h / 2, 0.22, 'b12', 10) +
		`<rect x="${cx - w / 2}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${bg}" ${stroke}/>` +
		T(cx, y + h / 2 + size * 0.35, text, { size, font, fill: fg, anchor: 'middle' })
	);
}

function shadowRect(x, y, w, h, rx, op = 0.28, blur = 'b20', dy = 18) {
	return `<rect x="${x}" y="${y + dy}" width="${w}" height="${h}" rx="${rx}" fill="#000" opacity="${op}" filter="url(#${blur})"/>`;
}

const footer = (fill) => T(500, 1458, 'smart-pick.pages.dev', { size: 30, font: F.ui, weight: 600, fill, anchor: 'middle', op: 0.8 });

const check = (x, y, s, color, sw = 8) => `<path d="M${x - s * 0.5} ${y} L${x - s * 0.12} ${y + s * 0.4} L${x + s * 0.55} ${y - s * 0.42}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
const cross = (x, y, s, color, sw = 8) => `<path d="M${x - s * 0.4} ${y - s * 0.4} L${x + s * 0.4} ${y + s * 0.4} M${x + s * 0.4} ${y - s * 0.4} L${x - s * 0.4} ${y + s * 0.4}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round"/>`;
const mag = (x, y, r, color) => `<circle cx="${x}" cy="${y - r * 0.2}" r="${r}" fill="none" stroke="${color}" stroke-width="${r * 0.28}"/><path d="M${x + r * 0.7} ${y + r * 0.5} L${x + r * 1.35} ${y + r * 1.15}" stroke="${color}" stroke-width="${r * 0.32}" stroke-linecap="round"/>`;

const DEFS = `
<filter id="b8" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>
<filter id="b12" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="12"/></filter>
<filter id="b20" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="20"/></filter>
<filter id="b40" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="40"/></filter>
<filter id="noise" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
<pattern id="hazard" width="56" height="56" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="28" height="56" fill="#111"/></pattern>`;

const doc = (body) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${DEFS}</defs>${body}</svg>`;

let PRODUCT = '';
async function loadProduct() {
	const src = path.join(ROOT, 'src/assets/phytomem-hero.jpg');
	const buf = await sharp(src).extract({ left: 604, top: 120, width: 342, height: 272 }).resize({ width: 620, kernel: 'lanczos3' }).sharpen().png().toBuffer();
	PRODUCT = `data:image/png;base64,${buf.toString('base64')}`;
}

const T_ = {};

T_.search = async (p) => {
	let s = `<rect width="1000" height="1500" fill="${C.cream}"/><circle cx="920" cy="110" r="240" fill="${C.saffron}" opacity=".2"/><circle cx="60" cy="1400" r="280" fill="${C.saffron}" opacity=".15"/>`;
	s += T(500, 150, p.kicker, { size: 30, font: F.black, fill: C.deep, anchor: 'middle', ls: 5 });
	const hb = await head(p.head, { y: 200, maxSize: 104, fill: C.navy });
	s += hb.svg;
	const by = hb.bottom + 60;
	s += shadowRect(70, by, 860, 124, 62, 0.2);
	s += `<rect x="70" y="${by}" width="860" height="124" rx="62" fill="#fff" stroke="#e6dfcf" stroke-width="2"/>`;
	s += mag(138, by + 66, 20, '#8a8a8a');
	const qs = await fit([p.query], F.ui, 640, 44);
	s += T(190, by + 62 + qs * 0.35, p.query, { size: qs, fill: '#202124' });
	const qw = ((await w100(p.query, F.ui)) * qs) / 100;
	s += `<rect x="${198 + qw}" y="${by + 34}" width="5" height="56" rx="2" fill="${C.deep}"/>`;
	const dy = by + 146;
	const dh = p.suggest.length * 84 + 24;
	s += shadowRect(70, dy, 860, dh, 32, 0.12);
	s += `<rect x="70" y="${dy}" width="860" height="${dh}" rx="32" fill="#fff"/>`;
	for (const [i, q] of p.suggest.entries()) {
		const y = dy + 12 + i * 84 + 42;
		const qsz = await fit([q], F.ui, 660, 34);
		s += mag(140, y, 13, '#b0b0b0') + T(190, y + 12, q, { size: qsz, fill: '#5f6368' });
	}
	const ab = await head(p.answer, { y: dy + dh + 80, maxSize: 96, fill: C.deep });
	s += ab.svg;
	s += await pill(500, Math.max(ab.bottom + 50, 1250), p.cta, { bg: C.navy, fg: '#fff' });
	return s + footer(C.navy);
};

T_.sticky = async (p) => {
	let s = `<rect width="1000" height="1500" fill="#b5844f"/><rect width="1000" height="1500" filter="url(#noise)" opacity=".28"/><rect width="1000" height="1500" fill="#5a3a1a" opacity=".12"/>`;
	let n = `<g transform="rotate(-2.5 500 600)">`;
	n += shadowRect(120, 150, 760, 880, 6, 0.35, 'b20', 22);
	n += `<rect x="120" y="150" width="760" height="880" rx="6" fill="#ffe873"/><rect x="120" y="930" width="760" height="100" fill="#f4d64a" opacity=".55"/>`;
	n += `<rect x="390" y="118" width="220" height="64" fill="#fff" opacity=".55" transform="rotate(3 500 150)"/>`;
	let y = 230;
	for (const l of p.noteTitle) {
		n += T(175, y + 52, l, { size: 54, font: F.hand, weight: 700, fill: C.navy });
		y += 72;
	}
	n += `<path d="M175 ${y + 10} q 40 -14 80 0 t 80 0 t 80 0 t 80 0 t 80 0 t 80 0" fill="none" stroke="${C.deep}" stroke-width="5" stroke-linecap="round"/>`;
	y += 60;
	for (const item of p.items) {
		const size = 48;
		const ls = await wrap(item, F.hand, size, p.mode === 'check' ? 560 : 640);
		if (p.mode === 'check') {
			n += `<rect x="175" y="${y + 6}" width="54" height="54" rx="8" fill="none" stroke="${C.navy}" stroke-width="5"/>` + check(205, y + 30, 46, C.red, 9);
		}
		const tx = p.mode === 'check' ? 255 : 175;
		for (const [i, l] of ls.entries()) {
			n += T(tx, y + 50 + i * 62, l, { size, font: F.hand, fill: '#262626' });
			if (p.mode === 'strike') {
				const lw = ((await w100(l, F.hand)) * size) / 100;
				n += `<path d="M${tx - 8} ${y + 34 + i * 62} q ${lw / 2} -10 ${lw + 16} 4" fill="none" stroke="${C.red}" stroke-width="6" stroke-linecap="round"/>`;
			}
		}
		y += ls.length * 62 + 34;
	}
	n += `</g>`;
	s += n;
	s += shadowRect(70, 1095, 860, 285, 40, 0.35);
	s += `<rect x="70" y="1095" width="860" height="285" rx="40" fill="${C.navy}"/>`;
	const hb = await head(p.banner, { y: 1125, maxW: 760, maxSize: 76, fill: '#fff' });
	s += hb.svg;
	s += T(500, hb.bottom + 50, p.cta, { size: 36, font: F.black, fill: C.saffron, anchor: 'middle' });
	return s + footer('#fff');
};

T_.split = async (p) => {
	let s = `<rect width="1000" height="1500" fill="#fffaf2"/><rect width="1000" height="370" fill="${C.navy}"/>`;
	s += T(500, 96, p.kicker, { size: 30, font: F.black, fill: C.saffron, anchor: 'middle', ls: 5 });
	s += (await head(p.head, { y: 120, maxSize: 112, fill: '#fff' })).svg;
	const cols = [
		{ x: 40, data: p.left, tint: '#e6f4ea', color: C.green, icon: 'check' },
		{ x: 510, data: p.right, tint: '#fde8e8', color: C.red, icon: 'cross' },
	];
	for (const c of cols) {
		s += shadowRect(c.x, 410, 450, 860, 36, 0.12);
		s += `<rect x="${c.x}" y="410" width="450" height="860" rx="36" fill="${c.tint}"/>`;
		s += `<rect x="${c.x}" y="410" width="450" height="110" rx="36" fill="${c.color}"/><rect x="${c.x}" y="480" width="450" height="40" fill="${c.color}"/>`;
		const ls = await fit([c.data.label], F.impact, 380, 52);
		s += T(c.x + 225, 485, c.data.label, { size: ls, font: F.impact, fill: '#fff', anchor: 'middle', ls: 1 });
		let y = 560;
		for (const item of c.data.items) {
			s += c.icon === 'check' ? check(c.x + 42, y + 22, 30, c.color, 7) : cross(c.x + 42, y + 22, 30, c.color, 7);
			const pr = await para(item, { x: c.x + 76, y, maxW: 350, size: 37, fill: '#1f2937', lh: 1.22 });
			s += pr.svg;
			y = pr.bottom + 34;
		}
	}
	s += await pill(500, 1305, p.cta, { bg: C.deep, fg: '#fff' });
	return s + footer(C.navy);
};

T_.quiz = async (p) => {
	let s = `<defs><linearGradient id="qg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f1a35"/><stop offset="1" stop-color="#26174a"/></linearGradient></defs><rect width="1000" height="1500" fill="url(#qg)"/><circle cx="900" cy="200" r="300" fill="${C.saffron}" opacity=".08"/>`;
	s += await pill(500, 90, p.kicker, { bg: C.saffron, fg: C.navy, size: 32, h: 76, padX: 40 });
	const hb = await head(p.head, { y: 210, maxSize: 118, fill: '#fff' });
	s += hb.svg;
	let y = hb.bottom + 60;
	for (const [i, item] of p.items.entries()) {
		const on = p.ticked.includes(i);
		s += `<rect x="90" y="${y}" width="60" height="60" rx="12" fill="${on ? C.saffron : 'none'}" stroke="${C.saffron}" stroke-width="5"/>`;
		if (on) s += check(120, y + 30, 40, C.navy, 8);
		const pr = await para(item, { x: 185, y: y + 2, maxW: 720, size: 40, fill: '#fff', lh: 1.2 });
		s += pr.svg;
		y = Math.max(pr.bottom, y + 60) + 44;
	}
	const rb = await para(p.result, { x: 500, y: y + 20, maxW: 820, size: 50, font: F.serif, weight: 700, style: 'italic', fill: C.saffron, anchor: 'middle', lh: 1.15 });
	s += rb.svg;
	s += await pill(500, Math.max(rb.bottom + 50, 1260), p.cta, { bg: C.cream, fg: C.navy });
	return s + footer('#fff');
};

T_.stamp = async (p) => {
	let s = `<defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f9b233"/><stop offset="1" stop-color="#d4501a"/></linearGradient></defs><rect width="1000" height="1500" fill="url(#sg)"/><circle cx="150" cy="200" r="260" fill="#fff" opacity=".08"/>`;
	s += T(500, 150, p.kicker, { size: 34, font: F.black, fill: C.navy, anchor: 'middle', ls: 5 });
	const hb = await head(p.head, { y: 190, maxSize: 175, fill: '#fff', shadow: true, lh: 1.0 });
	s += hb.svg;
	const sy = hb.bottom + 40;
	const ss = await fit([p.stamp], F.impact, 640, 80);
	const sw = ((await w100(p.stamp, F.impact)) * ss) / 100 + 90;
	s += `<g transform="rotate(-8 500 ${sy + 75})" opacity=".95"><rect x="${500 - sw / 2}" y="${sy}" width="${sw}" height="150" rx="18" fill="#fff" opacity=".15"/><rect x="${500 - sw / 2}" y="${sy}" width="${sw}" height="150" rx="18" fill="none" stroke="${C.red}" stroke-width="11"/><rect x="${500 - sw / 2 + 14}" y="${sy + 14}" width="${sw - 28}" height="122" rx="10" fill="none" stroke="${C.red}" stroke-width="4"/>${T(500, sy + 75 + ss * 0.36, p.stamp, { size: ss, font: F.impact, fill: C.red, anchor: 'middle', ls: 2 })}</g>`;
	const cy = sy + 230;
	const pr = await para(p.body, { x: 500, y: cy + 50, maxW: 740, size: 38, fill: C.navy, anchor: 'middle', lh: 1.3 });
	const ch = pr.bottom - cy + 190;
	s += shadowRect(80, cy, 840, ch, 40, 0.25);
	s += `<rect x="80" y="${cy}" width="840" height="${ch}" rx="40" fill="#fff"/>`;
	s += pr.svg;
	s += await pill(500, pr.bottom + 40, p.cta, { bg: C.navy, fg: '#fff' });
	return s + footer('#fff');
};

async function tape(y, angle, text) {
	const unit = `${text}  •  `;
	return `<g transform="rotate(${angle} 500 ${y})">${shadowRect(-100, y - 60, 1200, 120, 0, 0.4, 'b12', 10)}<rect x="-100" y="${y - 60}" width="1200" height="120" fill="${C.yellow}"/><rect x="-100" y="${y - 60}" width="1200" height="20" fill="url(#hazard)"/><rect x="-100" y="${y + 40}" width="1200" height="20" fill="url(#hazard)"/>${T(500, y + 17, unit.repeat(6), { size: 44, font: F.impact, fill: '#111', anchor: 'middle', ls: 3 })}</g>`;
}

T_.tape = async (p) => {
	let s = `<rect width="1000" height="1500" fill="#141414"/><circle cx="500" cy="700" r="520" fill="${C.yellow}" opacity=".06" filter="url(#b40)"/>`;
	s += await tape(150, -5, p.tapeText);
	const sb = await head([p.stop], { y: 280, maxSize: 210, fill: C.yellow, maxW: 820 });
	s += sb.svg;
	const hb = await head(p.head, { y: sb.bottom + 20, maxSize: 82, fill: '#fff', maxW: 840 });
	s += hb.svg;
	let y = hb.bottom + 50;
	for (const b of p.bullets) {
		s += `<path d="M110 ${y + 10} L140 ${y + 28} L110 ${y + 46} Z" fill="${C.yellow}"/>`;
		const pr = await para(b, { x: 170, y, maxW: 740, size: 44, fill: '#f1f1f1', lh: 1.22 });
		s += pr.svg;
		y = pr.bottom + 30;
	}
	s += await pill(500, Math.max(y + 30, 1090), p.cta, { bg: C.yellow, fg: '#111' });
	s += await tape(1330, 4, p.tapeText);
	return s + footer('#fff');
};

T_.product = async (p) => {
	let s = `<defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7a531"/><stop offset="1" stop-color="#b9441a"/></linearGradient></defs><rect width="1000" height="1500" fill="url(#pg)"/><circle cx="880" cy="160" r="260" fill="#fff" opacity=".1"/><circle cx="100" cy="1250" r="300" fill="#fff" opacity=".08"/>`;
	s += T(500, 140, p.kicker, { size: 32, font: F.black, fill: '#fff4e0', anchor: 'middle', ls: 6 });
	const hb = await head(p.head, { y: 175, maxSize: 140, fill: '#fff', shadow: true, lh: 1.0 });
	s += hb.svg;
	const cy = hb.bottom + 45;
	s += shadowRect(160, cy, 680, 520, 44, 0.3);
	s += `<rect x="160" y="${cy}" width="680" height="520" rx="44" fill="#fff"/>`;
	s += `<image x="190" y="${cy + 10}" width="620" height="498" href="${PRODUCT}" xlink:href="${PRODUCT}" preserveAspectRatio="xMidYMid meet"/>`;
	let y = cy + 570;
	const chipSize = 32;
	const widths = [];
	for (const c of p.chips) widths.push(((await w100(c, F.black)) * chipSize) / 100 + 56);
	const total = widths.reduce((a, b) => a + b, 0) + (p.chips.length - 1) * 16;
	let x = 500 - total / 2;
	p.chips.forEach((c, i) => {
		s += `<rect x="${x}" y="${y}" width="${widths[i]}" height="70" rx="35" fill="${C.navy}" opacity=".85"/>` + T(x + widths[i] / 2, y + 47, c, { size: chipSize, font: F.black, fill: '#fff', anchor: 'middle' });
		x += widths[i] + 16;
	});
	s += await pill(500, Math.max(y + 120, 1260), p.cta, { bg: C.cream, fg: C.navy });
	return s + footer('#fff');
};

T_.receipt = async (p) => {
	let s = `<rect width="1000" height="1500" fill="${C.sage}"/><rect width="1000" height="1500" filter="url(#noise)" opacity=".08"/>`;
	const hb = await head(p.head, { y: 80, maxSize: 100, fill: C.cream });
	s += hb.svg;
	const top = hb.bottom + 50;
	const rowH = 84;
	const bottom = top + 150 + p.rows.length * rowH + 190;
	let zig = `M140 ${top}`;
	for (let x = 140; x < 860; x += 30) zig += ` L${x + 15} ${top - 14} L${x + 30} ${top}`;
	zig += ` L860 ${bottom}`;
	for (let x = 860; x > 140; x -= 30) zig += ` L${x - 15} ${bottom + 14} L${x - 30} ${bottom}`;
	zig += ' Z';
	s += `<path d="${zig}" fill="#000" opacity=".3" filter="url(#b20)" transform="translate(0 18)"/><path d="${zig}" fill="#fffdf7"/>`;
	s += T(500, top + 70, p.receiptTitle, { size: 36, font: F.mono, weight: 700, fill: '#222', anchor: 'middle', ls: 2 });
	s += `<line x1="180" y1="${top + 110}" x2="820" y2="${top + 110}" stroke="#333" stroke-width="3" stroke-dasharray="12 10"/>`;
	let y = top + 160;
	for (const [label, value] of p.rows) {
		const vs = await fit([value], F.mono, 300, 34, 700);
		const vw = ((await w100(value, F.mono, 700)) * vs) / 100;
		const lw = ((await w100(label, F.mono)) * 32) / 100;
		s += T(185, y + 22, label, { size: 32, font: F.mono, fill: '#333' });
		s += `<line x1="${200 + lw}" y1="${y + 18}" x2="${800 - vw}" y2="${y + 18}" stroke="#999" stroke-width="3" stroke-dasharray="3 9" stroke-linecap="round"/>`;
		s += T(815, y + 22, value, { size: vs, font: F.mono, weight: 700, fill: '#111', anchor: 'end' });
		y += rowH;
	}
	s += `<line x1="180" y1="${y + 4}" x2="820" y2="${y + 4}" stroke="#333" stroke-width="3" stroke-dasharray="12 10"/>`;
	s += T(185, y + 80, p.total[0], { size: 44, font: F.mono, weight: 700, fill: '#111' });
	const ts = await fit([p.total[1]], F.mono, 380, 44, 700);
	s += T(815, y + 80, p.total[1], { size: ts, font: F.mono, weight: 700, fill: C.deep, anchor: 'end' });
	s += T(500, y + 140, '* thank you for reading the fine print *', { size: 24, font: F.mono, fill: '#777', anchor: 'middle' });
	s += await pill(500, Math.max(bottom + 70, 1270), p.cta, { bg: C.saffron, fg: C.navy });
	return s + footer(C.cream);
};

T_.bignum = async (p) => {
	let s = `<rect width="1000" height="1500" fill="${C.cream}"/><circle cx="500" cy="420" r="330" fill="${C.saffron}" opacity=".18"/>`;
	s += T(500, 690, p.num, { size: 700, font: F.impact, fill: C.deep, anchor: 'middle' });
	const hb = await head(p.head, { y: 760, maxSize: 92, fill: C.navy });
	s += hb.svg;
	const cy = hb.bottom + 45;
	const pr = await para(p.teaser, { x: 300, y: cy + 46, maxW: 580, size: 38, fill: '#fff', lh: 1.25 });
	const ch = Math.max(210, pr.bottom - cy + 46);
	s += shadowRect(70, cy, 860, ch, 36, 0.25);
	s += `<rect x="70" y="${cy}" width="860" height="${ch}" rx="36" fill="${C.navy}"/>`;
	s += `<circle cx="185" cy="${cy + ch / 2}" r="78" fill="${C.saffron}"/>` + T(185, cy + ch / 2 + 26, p.badge, { size: 72, font: F.impact, fill: C.navy, anchor: 'middle' });
	s += pr.svg;
	s += await pill(500, Math.max(cy + ch + 55, 1270), p.cta, { bg: C.deep, fg: '#fff' });
	return s + footer(C.navy);
};

const ICON_COLORS = ['#f6a623', '#7bb661', '#e0b100', '#c46a2f', '#3fa7a0', '#a77bd6', '#2f8f6f', '#4a8bd6', '#e8692d', '#d9d9d9'];
const leaf = (x, y, r) => `<path d="M${x - r * 0.55} ${y + r * 0.5} C ${x - r * 0.6} ${y - r * 0.3} ${x} ${y - r * 0.7} ${x + r * 0.6} ${y - r * 0.6} C ${x + r * 0.65} ${y + r * 0.05} ${x + r * 0.1} ${y + r * 0.55} ${x - r * 0.55} ${y + r * 0.5} Z M${x - r * 0.55} ${y + r * 0.5} L ${x + r * 0.25} ${y - r * 0.25}" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>`;

T_.grid = async (p) => {
	let s = `<defs><radialGradient id="gg" cx=".5" cy=".3" r=".9"><stop offset="0" stop-color="#3d2463"/><stop offset="1" stop-color="#1a0f2e"/></radialGradient></defs><rect width="1000" height="1500" fill="url(#gg)"/>`;
	const hb = await head(p.head, { y: 80, maxSize: 110, fill: '#fff' });
	s += hb.svg;
	s += T(500, hb.bottom + 50, p.sub, { size: 32, font: F.ui, weight: 600, fill: C.saffron, anchor: 'middle' });
	const y0 = hb.bottom + 95;
	for (const [i, name] of p.items.entries()) {
		const col = i % 2;
		const row = Math.floor(i / 2);
		const x = col ? 515 : 60;
		const y = y0 + row * 158;
		s += `<rect x="${x}" y="${y}" width="425" height="140" rx="28" fill="#fff" opacity=".08"/><rect x="${x}" y="${y}" width="425" height="140" rx="28" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="2"/>`;
		s += `<circle cx="${x + 72}" cy="${y + 70}" r="44" fill="${ICON_COLORS[i]}"/>` + leaf(x + 72, y + 72, 30);
		const ls = name.split('|');
		const sz = await fit(ls, F.ui, 285, 36, 700);
		ls.forEach((l, j) => {
			s += T(x + 136, y + 70 + sz * 0.35 + (j - (ls.length - 1) / 2) * sz * 1.15, l, { size: sz, font: F.ui, weight: 700, fill: '#fff' });
		});
	}
	const endY = y0 + Math.ceil(p.items.length / 2) * 158;
	s += await pill(500, Math.max(endY + 40, 1270), p.cta, { bg: C.saffron, fg: C.navy });
	return s + footer('#fff');
};

T_.chat = async (p) => {
	let s = `<rect width="1000" height="1500" fill="#e7ebf7"/><circle cx="880" cy="980" r="260" fill="${C.saffron}" opacity=".18"/><circle cx="100" cy="200" r="220" fill="#9db4ff" opacity=".25"/>`;
	s += shadowRect(160, 70, 680, 960, 80, 0.3, 'b20', 24);
	s += `<rect x="160" y="70" width="680" height="960" rx="80" fill="#111"/><rect x="180" y="90" width="640" height="920" rx="62" fill="#fff"/>`;
	s += `<path d="M180 252 L180 152 Q180 90 242 90 L758 90 Q820 90 820 152 L820 252 Z" fill="#f4f4f7"/><line x1="180" y1="252" x2="820" y2="252" stroke="#e1e1e6" stroke-width="2"/>`;
	s += `<rect x="440" y="104" width="120" height="26" rx="13" fill="#111"/>`;
	s += `<circle cx="500" cy="180" r="34" fill="${C.saffron}"/>` + T(500, 192, p.contact[0], { size: 34, font: F.black, fill: '#fff', anchor: 'middle' });
	s += T(500, 240, p.contact, { size: 24, font: F.ui, weight: 600, fill: '#333', anchor: 'middle' });
	let y = 290;
	for (const m of p.msgs) {
		const size = 32;
		const ls = await wrap(m.text, F.ui, size, 400);
		let tw = 0;
		for (const l of ls) tw = Math.max(tw, ((await w100(l, F.ui)) * size) / 100);
		const bw = tw + 56;
		const bh = ls.length * 42 + 36;
		const me = m.from === 'me';
		const bx = me ? 790 - bw : 210;
		s += `<rect x="${bx}" y="${y}" width="${bw}" height="${bh}" rx="30" fill="${me ? '#0a84ff' : '#e9e9eb'}"/>`;
		ls.forEach((l, i) => {
			s += T(bx + 28, y + 50 + i * 42, l, { size, fill: me ? '#fff' : '#111' });
		});
		y += bh + 26;
	}
	s += T(790, y + 6, 'Read', { size: 22, fill: '#8e8e93', anchor: 'end' });
	const hb = await head(p.head, { y: 1065, maxSize: 96, fill: C.navy });
	s += hb.svg;
	s += await pill(500, Math.max(hb.bottom + 40, 1290), p.cta, { bg: C.deep, fg: '#fff' });
	return s + footer(C.navy);
};

T_.calendar = async (p) => {
	let s = `<defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#15234a"/><stop offset="1" stop-color="#0d1530"/></linearGradient></defs><rect width="1000" height="1500" fill="url(#cg)"/><circle cx="880" cy="120" r="240" fill="${C.saffron}" opacity=".12"/>`;
	const hb = await head(p.head, { y: 80, maxSize: 150, fill: '#fff', lh: 1.0 });
	s += hb.svg;
	const cy = hb.bottom + 45;
	s += shadowRect(70, cy, 860, 610, 40, 0.4);
	s += `<rect x="70" y="${cy}" width="860" height="610" rx="40" fill="#fff"/>`;
	s += T(115, cy + 72, 'DAY 1', { size: 30, font: F.black, fill: C.navy, ls: 2 }) + T(885, cy + 72, 'DAY 60', { size: 30, font: F.black, fill: C.deep, anchor: 'end', ls: 2 });
	const g0x = 117;
	const g0y = cy + 110;
	for (let i = 0; i < 60; i++) {
		const x = g0x + (i % 10) * 78;
		const y = g0y + Math.floor(i / 10) * 78;
		const last = i === 59;
		s += `<rect x="${x}" y="${y}" width="64" height="64" rx="12" fill="${last ? C.deep : '#fff3df'}" stroke="${last ? C.deep : '#f1d3a3'}" stroke-width="2"/>`;
		s += last ? T(x + 32, y + 43, '60', { size: 28, font: F.black, fill: '#fff', anchor: 'middle' }) : check(x + 32, y + 33, 30, C.saffron, 6);
	}
	const pr = await para(p.text, { x: 500, y: cy + 650, maxW: 800, size: 38, fill: '#fff', anchor: 'middle', lh: 1.3 });
	s += pr.svg;
	s += await pill(500, Math.max(pr.bottom + 45, 1270), p.cta, { bg: C.saffron, fg: C.navy });
	return s + footer('#fff');
};

T_.quote = async (p) => {
	let s = `<rect width="1000" height="1500" fill="${C.cream}"/><circle cx="1000" cy="1500" r="420" fill="${C.saffron}" opacity=".16"/>`;
	s += T(70, 400, '“', { size: 520, font: F.serif, weight: 700, fill: C.saffron, op: 0.45 });
	const qb = await head(p.quote, { y: 300, x: 90, anchor: 'start', maxW: 830, maxSize: 150, font: F.serif, weight: 700, style: 'italic', fill: C.navy, lh: 1.12 });
	s += qb.svg;
	s += T(90, qb.bottom + 60, p.attribution, { size: 38, font: F.ui, weight: 600, fill: '#6b6b6b' });
	const ly = qb.bottom + 130;
	s += `<rect x="90" y="${ly}" width="140" height="10" rx="5" fill="${C.deep}"/>`;
	const hb = await head(p.head, { y: ly + 55, x: 90, anchor: 'start', maxW: 820, maxSize: 120, fill: C.deep });
	s += hb.svg;
	s += await pill(500, Math.max(hb.bottom + 60, 1270), p.cta, { bg: C.navy, fg: '#fff' });
	return s + footer(C.navy);
};

const HEAD_PATH = 'M200 40 C 312 40 384 122 384 232 C 384 292 364 332 344 362 L 344 470 L 176 470 L 176 414 L 128 414 C 108 414 98 398 98 378 L 98 342 L 74 332 C 62 326 62 314 70 304 L 98 262 C 92 140 120 40 200 40 Z';

T_.fog = async (p) => {
	let s = `<defs><linearGradient id="fg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e4eaf2"/><stop offset="1" stop-color="#8d9fb7"/></linearGradient></defs><rect width="1000" height="1500" fill="url(#fg)"/>`;
	const hb = await head(p.head, { y: 70, maxSize: 150, fill: C.navy, lh: 1.0 });
	s += hb.svg;
	const oy = hb.bottom + 20;
	s += `<g transform="translate(250 ${oy}) scale(1.3)"><path d="${HEAD_PATH}" fill="${C.navy}"/></g>`;
	const clouds = [
		[540, 160, 90],
		[640, 130, 80],
		[470, 210, 70],
		[700, 220, 90],
		[590, 260, 100],
		[430, 120, 60],
		[760, 150, 60],
	];
	for (const [cx, cy, r] of clouds) s += `<circle cx="${cx}" cy="${oy + cy}" r="${r}" fill="#fff" opacity=".75" filter="url(#b20)"/>`;
	s += `<circle cx="580" cy="${oy + 200}" r="16" fill="${C.saffron}"/><circle cx="580" cy="${oy + 200}" r="40" fill="${C.saffron}" opacity=".25"/>`;
	const cy = oy + 600;
	const pr = await para(p.body, { x: 500, y: cy + 45, maxW: 760, size: 40, fill: C.navy, anchor: 'middle', lh: 1.28 });
	const ch = pr.bottom - cy + 190;
	s += shadowRect(80, cy, 840, ch, 40, 0.25);
	s += `<rect x="80" y="${cy}" width="840" height="${ch}" rx="40" fill="#fff"/>`;
	s += pr.svg;
	s += await pill(500, pr.bottom + 40, p.cta, { bg: C.deep, fg: '#fff' });
	return s + footer(C.navy);
};

T_.timeline = async (p) => {
	let s = `<rect width="1000" height="1500" fill="#fff8ee"/><circle cx="950" cy="80" r="230" fill="${C.saffron}" opacity=".2"/>`;
	s += T(500, 120, p.kicker, { size: 30, font: F.black, fill: C.deep, anchor: 'middle', ls: 5 });
	const hb = await head(p.head, { y: 150, maxSize: 96, fill: C.navy });
	s += hb.svg;
	const y0 = hb.bottom + 70;
	const step = 178;
	s += `<line x1="170" y1="${y0}" x2="170" y2="${y0 + (p.items.length - 1) * step}" stroke="${C.saffron}" stroke-width="8" stroke-linecap="round"/>`;
	for (const [i, [time, label, sub]] of p.items.entries()) {
		const y = y0 + i * step;
		s += `<circle cx="170" cy="${y}" r="58" fill="${C.navy}" stroke="${C.saffron}" stroke-width="6"/>`;
		const ts = await fit([time], F.black, 86, 30);
		s += T(170, y + ts * 0.36, time, { size: ts, font: F.black, fill: '#fff', anchor: 'middle' });
		const ls = await fit([label], F.black, 660, 42);
		s += T(262, y - 6, label, { size: ls, font: F.black, fill: C.navy });
		const ss = await fit([sub], F.ui, 660, 32);
		s += T(262, y + 42, sub, { size: ss, font: F.ui, weight: 600, fill: '#6b5a48' });
	}
	const end = y0 + (p.items.length - 1) * step + 90;
	s += await pill(500, Math.max(end + 30, 1270), p.cta, { bg: C.deep, fg: '#fff' });
	return s + footer(C.navy);
};

T_.vs = async (p) => {
	let s = `<rect width="1000" height="1500" fill="#f2ede4"/>`;
	const hb = await head(p.head, { y: 70, maxSize: 130, fill: C.navy, lh: 1.0 });
	s += hb.svg;
	const cards = [
		{ d: p.a, color: '#1d4e89', y: hb.bottom + 40 },
		{ d: p.b, color: '#5b2a6e', y: 0 },
	];
	const ch = 420;
	cards[1].y = cards[0].y + ch + 50;
	for (const c of cards) {
		s += shadowRect(70, c.y, 860, ch, 40, 0.2);
		s += `<rect x="70" y="${c.y}" width="860" height="${ch}" rx="40" fill="${c.color}"/>`;
		s += T(120, c.y + 92, c.d.label, { size: 64, font: F.impact, fill: '#fff', ls: 1 });
		let y = c.y + 140;
		for (const item of c.d.items) {
			s += `<circle cx="138" cy="${y + 24}" r="9" fill="${C.saffron}"/>`;
			const pr = await para(item, { x: 168, y, maxW: 720, size: 38, fill: '#fff', lh: 1.2 });
			s += pr.svg;
			y = pr.bottom + 24;
		}
	}
	const vy = cards[0].y + ch + 25;
	s += `<circle cx="500" cy="${vy}" r="72" fill="${C.saffron}" stroke="#f2ede4" stroke-width="12"/>` + T(500, vy + 24, 'VS', { size: 66, font: F.impact, fill: C.navy, anchor: 'middle' });
	s += await pill(500, Math.max(cards[1].y + ch + 50, 1280), p.cta, { bg: C.deep, fg: '#fff' });
	return s + footer(C.navy);
};

T_.numbered = async (p) => {
	let s = `<rect width="1000" height="1500" fill="#fff7ec"/><rect x="0" y="0" width="1000" height="16" fill="${C.deep}"/>`;
	const hb = await head(p.head, { y: 90, maxSize: 90, fill: C.navy });
	s += hb.svg;
	let y = hb.bottom + 60;
	for (const [i, item] of p.items.entries()) {
		s += `<circle cx="140" cy="${y + 40}" r="44" fill="${C.saffron}"/>` + T(140, y + 62, String(i + 1), { size: 62, font: F.impact, fill: C.navy, anchor: 'middle' });
		const sz = await fit([item], F.black, 700, 42);
		s += T(215, y + 55, item, { size: sz, font: F.black, fill: C.navy });
		y += 128;
	}
	s += await pill(500, Math.max(y + 30, 1270), p.cta, { bg: C.navy, fg: '#fff' });
	return s + footer(C.navy);
};

T_.spotlight = async (p) => {
	let s = `<defs><radialGradient id="spg" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#5b2d8c"/><stop offset="1" stop-color="#1c0d33"/></radialGradient><linearGradient id="pet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9a4f5"/><stop offset="1" stop-color="#7d47c9"/></linearGradient></defs><rect width="1000" height="1500" fill="url(#spg)"/>`;
	s += T(500, 120, p.kicker, { size: 30, font: F.black, fill: C.saffron, anchor: 'middle', ls: 5 });
	const hb = await head(p.head, { y: 150, maxSize: 84, fill: '#fff' });
	s += hb.svg;
	const fx = 500;
	const fy = hb.bottom + 300;
	s += `<circle cx="${fx}" cy="${fy}" r="250" fill="${C.saffron}" opacity=".12" filter="url(#b40)"/>`;
	for (let i = 0; i < 6; i++) s += `<ellipse cx="${fx}" cy="${fy - 120}" rx="62" ry="140" fill="url(#pet)" transform="rotate(${i * 60 + 30} ${fx} ${fy})" opacity=".95"/>`;
	s += `<path d="M${fx} ${fy} C ${fx - 20} ${fy - 80} ${fx - 70} ${fy - 130} ${fx - 90} ${fy - 190} M${fx} ${fy} C ${fx + 5} ${fy - 90} ${fx + 10} ${fy - 150} ${fx + 4} ${fy - 215} M${fx} ${fy} C ${fx + 30} ${fy - 80} ${fx + 80} ${fy - 120} ${fx + 100} ${fy - 180}" fill="none" stroke="#e8431a" stroke-width="13" stroke-linecap="round"/>`;
	s += `<circle cx="${fx}" cy="${fy}" r="26" fill="#ffd34d"/>`;
	const rb = await head([p.reveal], { y: fy + 200, maxSize: 190, fill: C.saffron, maxW: 820 });
	s += rb.svg;
	const pr = await para(p.body, { x: 500, y: rb.bottom + 20, maxW: 800, size: 36, fill: '#eee6ff', anchor: 'middle', lh: 1.3 });
	s += pr.svg;
	s += await pill(500, Math.max(pr.bottom + 45, 1270), p.cta, { bg: C.saffron, fg: C.navy });
	return s + footer('#fff');
};

T_.bigq = async (p) => {
	let s = `<defs><linearGradient id="bq" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#14213d"/><stop offset="1" stop-color="#3a1d5c"/></linearGradient></defs><rect width="1000" height="1500" fill="url(#bq)"/>`;
	s += T(560, 1260, '?', { size: 1300, font: F.impact, fill: '#fff', anchor: 'middle', op: 0.06 });
	s += T(500, 170, p.kicker, { size: 32, font: F.black, fill: C.saffron, anchor: 'middle', ls: 6 });
	const hb = await head(p.head, { y: 220, maxSize: 130, fill: '#fff', lh: 1.04 });
	s += hb.svg;
	s += `<rect x="430" y="${hb.bottom + 40}" width="140" height="10" rx="5" fill="${C.saffron}"/>`;
	const pr = await para(p.answer, { x: 500, y: hb.bottom + 90, maxW: 800, size: 50, font: F.serif, weight: 700, style: 'italic', fill: C.saffron, anchor: 'middle', lh: 1.2 });
	s += pr.svg;
	s += await pill(500, Math.max(pr.bottom + 60, 1270), p.cta, { bg: C.cream, fg: C.navy });
	return s + footer('#fff');
};

const TAGC = { green: ['#dcf2e3', '#1e6b40'], blue: ['#dde9fb', '#1d4e89'], teal: ['#d7f1ee', '#17695f'], gray: ['#ececec', '#555555'] };
T_.evidence = async (p) => {
	let s = `<rect width="1000" height="1500" fill="#ffffff"/><rect width="1000" height="330" fill="${C.cream}"/>`;
	s += T(500, 110, p.kicker, { size: 30, font: F.black, fill: C.deep, anchor: 'middle', ls: 5 });
	s += (await head(p.head, { y: 135, maxSize: 90, fill: C.navy })).svg;
	let y = 380;
	for (const [name, tag, color] of p.rows) {
		s += T(80, y + 52, name, { size: 38, font: F.black, fill: C.navy });
		const [bg, fg] = TAGC[color];
		const tw = ((await w100(tag, F.ui, 700)) * 30) / 100 + 48;
		s += `<rect x="${920 - tw}" y="${y + 12}" width="${tw}" height="58" rx="29" fill="${bg}"/>` + T(920 - tw / 2, y + 52, tag, { size: 30, font: F.ui, weight: 700, fill: fg, anchor: 'middle' });
		s += `<line x1="80" y1="${y + 100}" x2="920" y2="${y + 100}" stroke="#eee" stroke-width="2"/>`;
		y += 106;
	}
	s += await pill(500, Math.max(y + 40, 1270), p.cta, { bg: C.deep, fg: '#fff' });
	return s + footer(C.navy);
};

const POSTS = {
	review: { slug: 'phytomem-one-review', board: 'Brain Health Supplements' },
	memory: { slug: 'memory-loss-after-50', board: 'Memory Tips After 50' },
	ingredients: { slug: 'phytomem-one-ingredients', board: 'Brain Health Supplements' },
	fog: { slug: 'brain-fog-after-50', board: 'Brain Fog Remedies' },
};

const PINS = [
	{
		post: 'review',
		t: 'product',
		kicker: 'HONEST REVIEW',
		head: ['PHYTOMEM ONE:', 'WORTH IT?'],
		chips: ['10 ingredients', '60-day guarantee', 'From $49'],
		cta: 'See our honest verdict →',
		title: 'Phytomem One Review: Is This Memory Supplement Worth It?',
		desc: 'Thinking about Phytomem One for memory and brain fog? We checked all 10 ingredients, the real price, the 60-day guarantee and who should skip it. Read the honest review before you buy.',
		alt: 'Phytomem One bottles with the question: worth it? 10 ingredients, 60-day guarantee, from $49.',
	},
	{
		post: 'review',
		t: 'tape',
		tapeText: 'READ BEFORE YOU BUY',
		stop: 'STOP.',
		head: ['Read this before you', 'buy Phytomem One'],
		bullets: ['What "toxic brain shards" really means', 'The real price per bottle', 'Who should skip it'],
		cta: 'Read the honest review →',
		title: 'Before You Buy Phytomem One: 3 Things to Know First',
		desc: 'Seen the Phytomem One ads? Before you order, read what "toxic brain shards" really means, what a bottle really costs, and who should skip this memory supplement.',
		alt: 'Caution tape and the words: Stop. Read this before you buy Phytomem One.',
	},
	{
		post: 'review',
		t: 'stamp',
		kicker: 'SEEN THE ADS?',
		head: ['“TOXIC BRAIN', 'SHARDS”?'],
		stamp: 'NOT A MEDICAL TERM',
		body: 'We searched the research for it and found nothing. Here is what the Phytomem One ads do not tell you.',
		cta: 'Get the facts →',
		title: 'Toxic Brain Shards? What the Phytomem One Ads Don’t Tell You',
		desc: 'The Phytomem One ads talk about "toxic brain shards". We looked for the term in the research and could not find it. Here is what the ads leave out, plus the real ingredient list and price.',
		alt: 'Toxic brain shards stamped: not a medical term.',
	},
	{
		post: 'review',
		t: 'receipt',
		head: ['WHAT PHYTOMEM ONE', 'REALLY COSTS'],
		receiptTitle: '*** PHYTOMEM ONE ***',
		rows: [
			['Per bottle', '$49-$79'],
			['Ingredients', '10'],
			['Guarantee', '60 days'],
			['Made for', 'Adults 55+'],
			['Sugar meds?', 'Ask doctor'],
		],
		total: ['VERDICT', 'Low-risk try'],
		cta: 'Full price breakdown →',
		title: 'Phytomem One Price: What It Really Costs (and the Guarantee)',
		desc: 'How much does Phytomem One cost? About $49 to $79 per bottle depending on the pack, with a 60-day money-back guarantee. See the full breakdown and who should ask a doctor first.',
		alt: 'A receipt listing Phytomem One price, ingredients, guarantee and verdict.',
	},
	{
		post: 'review',
		t: 'split',
		kicker: 'PHYTOMEM ONE',
		head: ['GOOD FIT', 'OR SKIP IT?'],
		left: { label: 'GOOD FIT', items: ['You are healthy and want one more memory habit', 'You already sleep, eat and move well', 'You want a money-back guarantee'] },
		right: { label: 'SKIP IT', items: ['You take blood sugar medicine (ask your doctor)', 'Your memory is getting worse fast', 'You only trust clinically proven products'] },
		cta: 'Which one are you? →',
		title: 'Is Phytomem One Right for You? Good Fit vs Skip It',
		desc: 'Not sure if Phytomem One is for you? Here is who it suits, who should skip it, and when to talk to a doctor first. Honest review of the memory supplement.',
		alt: 'Two columns: good fit and skip it, for Phytomem One.',
	},
	{
		post: 'review',
		t: 'calendar',
		head: ['TRY IT FOR', '60 DAYS'],
		text: 'Not for you? Phytomem One has a 60-day money-back guarantee. Read what you get and who should skip it first.',
		cta: 'Read the full review →',
		title: 'Phytomem One 60-Day Money-Back Guarantee: Is It Risk-Free?',
		desc: 'Phytomem One comes with a 60-day money-back guarantee. Before you try it, read what is inside, the real price, and who should skip this memory supplement.',
		alt: 'A 60-day calendar with every day checked off.',
	},
	{
		post: 'review',
		t: 'search',
		kicker: 'THE QUESTION EVERYONE ASKS',
		head: ['Does Phytomem One', 'actually work?'],
		query: 'does phytomem one really work',
		suggest: ['phytomem one ingredients', 'phytomem one side effects', 'phytomem one price', 'phytomem one reviews'],
		answer: ['We read the label', 'so you don’t have to'],
		cta: 'See what we found →',
		title: 'Does Phytomem One Really Work? Honest Review',
		desc: 'Does Phytomem One really work for memory and brain fog? We went through the ingredients, the research, the price and the guarantee so you can decide in 5 minutes.',
		alt: 'A search bar typing: does Phytomem One really work.',
	},
	{
		post: 'review',
		t: 'sticky',
		mode: 'check',
		noteTitle: ['Before I buy any', 'memory supplement:'],
		items: ['Read every ingredient', 'Check the real price', 'Check the money-back terms', 'Ask my doctor first'],
		banner: ['We did this for', 'Phytomem One'],
		cta: 'See the results →',
		title: 'Before You Buy Any Memory Supplement, Check These 4 Things',
		desc: 'A simple checklist before buying any memory supplement: ingredients, real price, money-back terms and a quick word with your doctor. See how Phytomem One scores.',
		alt: 'A sticky note checklist: before I buy any memory supplement.',
	},
	{
		post: 'memory',
		t: 'quote',
		quote: ['“Why did I', 'come in here', 'again?”'],
		attribution: '— almost everyone over 50',
		head: ['NORMAL AGING OR', 'A WARNING SIGN?'],
		cta: 'Know the difference →',
		title: 'Forgot Why You Walked Into a Room? What’s Normal After 50',
		desc: 'Walking into a room and forgetting why is very common after 50. Learn which memory changes are normal, which signs need a doctor, and 7 simple habits that protect your memory.',
		alt: 'Quote: why did I come in here again? Normal aging or a warning sign?',
	},
	{
		post: 'memory',
		t: 'search',
		kicker: 'ASKED A LOT AFTER 50',
		head: ['Is forgetting names', 'normal at 50?'],
		query: 'is forgetting names normal at 50',
		suggest: ['memory loss after 50 signs', 'normal forgetfulness vs dementia', 'how to improve memory after 50', 'why do i forget words'],
		answer: ['Mostly, yes.', 'Here’s when it’s not.'],
		cta: 'Read the guide →',
		title: 'Is Forgetting Names Normal at 50? Memory Loss After 50 Explained',
		desc: 'Forgetting names and words after 50 is usually normal. Here are the signs that are not, when to see a doctor, and 7 simple ways to keep your memory sharp.',
		alt: 'A search bar typing: is forgetting names normal at 50.',
	},
	{
		post: 'memory',
		t: 'split',
		kicker: 'MEMORY AFTER 50',
		head: ['NORMAL', 'OR NOT?'],
		left: { label: 'NORMAL', items: ['A name comes back to you later', 'Misplacing keys now and then', 'Forgetting why you walked into a room', 'Needing more reminders'] },
		right: { label: 'SEE A DOCTOR', items: ['Getting lost in places you know', 'Asking the same question again and again', 'Trouble paying bills', 'Confusion about the date'] },
		cta: 'Save this checklist →',
		title: 'Memory Loss After 50: Normal vs See a Doctor (Checklist)',
		desc: 'Is your forgetfulness normal aging? Use this simple checklist to tell normal memory changes after 50 from signs that need a doctor. Many causes are treatable.',
		alt: 'Checklist: normal memory changes after 50 vs signs to see a doctor.',
	},
	{
		post: 'memory',
		t: 'sticky',
		mode: 'strike',
		noteTitle: ['Things I forgot', 'this week:'],
		items: ['my keys (twice)', 'why I went upstairs', 'the neighbour’s name', 'where I parked'],
		banner: ['Normal after 50?', 'Or time to worry?'],
		cta: 'Read the honest answer →',
		title: 'Things I Forgot This Week: Is This Normal After 50?',
		desc: 'Keys, names, why you went upstairs... Is this normal memory loss after 50? Here is what is normal, what is not, and 7 simple habits that help.',
		alt: 'A sticky note listing things I forgot this week, crossed out.',
	},
	{
		post: 'memory',
		t: 'chat',
		contact: 'Family',
		msgs: [
			{ from: 'them', text: 'Dad, you told me this story yesterday' },
			{ from: 'me', text: 'Did I? I don’t remember telling you' },
			{ from: 'them', text: 'And you asked about Sunday lunch twice' },
			{ from: 'me', text: 'Should I be worried?' },
		],
		head: ['IS THIS NORMAL', 'MEMORY LOSS?'],
		cta: 'Signs to watch for →',
		title: 'Repeating Stories? Normal vs Worrying Memory Loss After 50',
		desc: 'Telling the same story twice or asking the same question again? Learn which memory changes are a normal part of aging and which signs mean it is time to see a doctor.',
		alt: 'Phone chat: Dad, you told me this story yesterday. Should I be worried?',
	},
	{
		post: 'memory',
		t: 'timeline',
		kicker: 'SAVE FOR LATER',
		head: ['A MEMORY-FRIENDLY', 'DAY AFTER 50'],
		items: [
			['7AM', 'Brisk 30-minute walk', 'More blood flow to the brain'],
			['1PM', 'Mediterranean lunch', 'Fish, olive oil, beans and greens'],
			['4PM', 'Call a friend', 'Loneliness is tied to memory decline'],
			['8PM', 'Puzzle or new skill', 'Builds new connections at any age'],
			['10PM', '7 to 8 hours of sleep', 'Your brain stores memories at night'],
		],
		cta: 'All 7 memory habits →',
		title: 'A Memory-Friendly Daily Routine After 50 (Save This)',
		desc: 'A simple daily routine to protect your memory after 50: walking, Mediterranean meals, time with friends, learning something new and good sleep. Save it for later.',
		alt: 'Daily timeline of memory-friendly habits after 50.',
	},
	{
		post: 'memory',
		t: 'bignum',
		num: '7',
		head: ['SIMPLE WAYS TO PROTECT', 'YOUR MEMORY AFTER 50'],
		badge: '#7',
		teaser: 'The one most people skip: get your hearing checked.',
		cta: 'See all 7 →',
		title: '7 Simple Ways to Protect Your Memory After 50',
		desc: '7 simple, science-backed habits to protect your memory after 50, including the one most people skip. Plus the signs that mean you should see a doctor.',
		alt: 'Big number 7: simple ways to protect your memory after 50.',
	},
	{
		post: 'memory',
		t: 'quiz',
		kicker: 'MEMORY CHECK',
		head: ['IS YOUR FORGETTING', 'NORMAL?'],
		items: ['The word comes back to you later', 'You misplace things now and then', 'Lists and reminders help', 'Daily life is not affected'],
		ticked: [0, 1, 2, 3],
		result: 'All four? That is usually normal aging.',
		cta: 'When to see a doctor →',
		title: 'Is Your Forgetfulness Normal? A Quick Memory Check After 50',
		desc: 'Take this quick memory check: if these four sound like you, it is usually normal aging. See the warning signs that need a doctor and 7 ways to protect your memory.',
		alt: 'Quick memory check with four ticked boxes.',
	},
	{
		post: 'ingredients',
		t: 'grid',
		head: ['WHAT’S INSIDE', 'PHYTOMEM ONE?'],
		sub: 'All 10 ingredients, explained simply',
		items: ['Saffron|extract', 'Olive leaf|extract', 'Berberine', 'Ceylon|cinnamon', 'Corosolic|acid', 'Kudzu flower|extract', 'Fucoxanthin', 'Fucoidan', 'Morosil', 'Xylitol'],
		cta: 'What each one does →',
		title: 'Phytomem One Ingredients: What’s Inside the Formula',
		desc: 'Saffron, berberine, olive leaf, Ceylon cinnamon and more. Here is every Phytomem One ingredient explained in plain language, what the research says and the safety notes.',
		alt: 'Grid of the 10 Phytomem One ingredients.',
	},
	{
		post: 'ingredients',
		t: 'spotlight',
		kicker: 'INSIDE PHYTOMEM ONE',
		head: ['The ingredient with the', 'most memory research'],
		reveal: 'SAFFRON',
		body: 'Small studies looked at saffron for mood and thinking in older adults. Here is what they found.',
		cta: 'Read the breakdown →',
		title: 'Saffron for Memory: The Phytomem One Ingredient With the Most Research',
		desc: 'Saffron is the Phytomem One ingredient with the most memory research. See what the small studies found, plus the rest of the ingredient list explained.',
		alt: 'A saffron flower with the word saffron.',
	},
	{
		post: 'ingredients',
		t: 'bigq',
		kicker: 'PHYTOMEM ONE',
		head: ['WHY IS THERE A', 'BLOOD SUGAR', 'INGREDIENT IN A', 'MEMORY SUPPLEMENT?'],
		answer: 'The surprising idea behind the formula.',
		cta: 'Find out why →',
		title: 'Why Does Phytomem One Have Blood Sugar Ingredients?',
		desc: 'Berberine, cinnamon and corosolic acid are known for blood sugar, not memory. So why are they in Phytomem One? Here is the idea behind the formula and what it means for you.',
		alt: 'Big question: why is there a blood sugar ingredient in a memory supplement?',
	},
	{
		post: 'ingredients',
		t: 'numbered',
		head: ['6 THINGS TO CHECK ON', 'ANY MEMORY SUPPLEMENT'],
		items: ['Every ingredient is named', 'The doses are shown', 'Ingredients have human studies', 'The claims are realistic', 'The warnings are clear', 'The guarantee is real'],
		cta: 'We checked Phytomem One →',
		title: '6 Things to Check on Any Memory Supplement Label',
		desc: 'Before you buy a memory supplement, check these 6 things on the label. We used this checklist on Phytomem One. See how it did.',
		alt: 'Numbered list: 6 things to check on any memory supplement label.',
	},
	{
		post: 'ingredients',
		t: 'tape',
		tapeText: 'DOG OWNERS',
		stop: 'DOG OWNERS!',
		head: ['One Phytomem One ingredient', 'is dangerous for dogs'],
		bullets: ['It is xylitol, a common sweetener', 'Safe for people, very dangerous for dogs', 'Keep the bottle out of reach'],
		cta: 'See all 10 ingredients →',
		title: 'Dog Owners: This Phytomem One Ingredient Is Dangerous for Dogs',
		desc: 'Phytomem One contains xylitol, a sweetener that is safe for people but very dangerous for dogs. Keep the bottle out of reach. See the full ingredient list explained.',
		alt: 'Caution tape: dog owners, one Phytomem One ingredient is dangerous for dogs.',
	},
	{
		post: 'ingredients',
		t: 'evidence',
		kicker: 'PHYTOMEM ONE',
		head: ['WHAT THE RESEARCH', 'REALLY SAYS'],
		rows: [
			['Saffron', 'Small memory studies', 'green'],
			['Berberine', 'Blood sugar', 'blue'],
			['Corosolic acid', 'Blood sugar', 'blue'],
			['Ceylon cinnamon', 'Blood sugar', 'blue'],
			['Olive leaf', 'Blood pressure', 'teal'],
			['Seaweed extracts', 'Limited research', 'gray'],
			['Kudzu flower', 'Limited research', 'gray'],
			['Xylitol', 'Sweetener', 'gray'],
		],
		cta: 'Full ingredient guide →',
		title: 'Phytomem One Ingredients: What the Research Really Says',
		desc: 'Which Phytomem One ingredients have memory research and which are known for blood sugar or blood pressure? A simple, honest breakdown of the formula.',
		alt: 'Table of Phytomem One ingredients and what each is known for.',
	},
	{
		post: 'ingredients',
		t: 'product',
		kicker: 'INGREDIENTS EXPLAINED',
		head: ['IS THE FORMULA', 'WORTH $49?'],
		chips: ['Saffron', 'Berberine', 'Olive leaf', '+7 more'],
		cta: 'See the full list →',
		title: 'Phytomem One Formula: Is It Worth $49 a Bottle?',
		desc: 'Phytomem One costs about $49 to $79 a bottle. Is the formula worth it? We explain every ingredient, what the research says and what to check on the label.',
		alt: 'Phytomem One bottles: is the formula worth $49?',
	},
	{
		post: 'ingredients',
		t: 'sticky',
		mode: 'check',
		noteTitle: ['Ask my doctor first', 'if I take:'],
		items: ['Diabetes medicine', 'Blood sugar medicine', 'Blood thinners', 'Other daily medicine'],
		banner: ['Phytomem One', 'safety notes'],
		cta: 'Read before you try it →',
		title: 'Is Phytomem One Safe? Who Should Ask a Doctor First',
		desc: 'Several Phytomem One ingredients can lower blood sugar. If you take diabetes medicine, blood thinners or other daily medicine, talk to your doctor first. Full safety notes inside.',
		alt: 'Sticky note: ask my doctor first if I take diabetes medicine, blood thinners.',
	},
	{
		post: 'fog',
		t: 'fog',
		head: ['BRAIN FOG', 'AFTER 50?'],
		body: 'It is often caused by everyday things you can fix. Here are the 7 most common.',
		cta: 'See the 7 causes →',
		title: 'Brain Fog After 50? 7 Common Causes You Can Fix',
		desc: 'Feeling foggy, slow or forgetful after 50? Brain fog often has everyday causes you can fix, like sleep, stress and low B12. See the 7 most common causes and what helps.',
		alt: 'A head silhouette full of fog: brain fog after 50?',
	},
	{
		post: 'fog',
		t: 'bignum',
		num: '7',
		head: ['COMMON CAUSES OF', 'BRAIN FOG AFTER 50'],
		badge: '#3',
		teaser: 'Found with a simple blood test, and easy to treat.',
		cta: 'See all 7 →',
		title: '7 Common Causes of Brain Fog After 50 (#3 Is Easy to Treat)',
		desc: 'Poor sleep, stress, low vitamin B12, thyroid problems and more. Here are the 7 most common causes of brain fog after 50, and #3 is found with a simple blood test.',
		alt: 'Big number 7: common causes of brain fog after 50.',
	},
	{
		post: 'fog',
		t: 'quiz',
		kicker: 'BRAIN FOG CHECK',
		head: ['SOUND', 'FAMILIAR?'],
		items: ['You lose your train of thought', 'Words won’t come when you need them', 'You read the same line twice', 'You feel slow and "not sharp"', 'You’re tired even after sleeping'],
		ticked: [0, 1, 3],
		result: 'Ticked 2 or more? Read this.',
		cta: '7 causes and fixes →',
		title: 'Brain Fog Symptoms: Sound Familiar? Causes and What Helps',
		desc: 'Losing your train of thought, struggling for words, feeling slow? These are classic brain fog symptoms. See the 7 common causes after 50 and simple fixes.',
		alt: 'Brain fog checklist with ticked boxes.',
	},
	{
		post: 'fog',
		t: 'vs',
		head: ['BRAIN FOG', 'VS DEMENTIA'],
		a: { label: 'BRAIN FOG', items: ['Usually temporary', 'Linked to sleep, stress or a vitamin level', 'Often fixable'] },
		b: { label: 'DEMENTIA', items: ['Progressive', 'Gradually affects daily life', 'Needs a doctor’s care'] },
		cta: 'Know the difference →',
		title: 'Brain Fog vs Dementia: What’s the Difference?',
		desc: 'Is it brain fog or something more serious? Brain fog is usually temporary and fixable, dementia is progressive. Learn the difference and when to see a doctor.',
		alt: 'Brain fog versus dementia comparison cards.',
	},
	{
		post: 'fog',
		t: 'search',
		kicker: 'YOU’RE NOT THE ONLY ONE',
		head: ['Why is my brain', 'so foggy lately?'],
		query: 'why is my brain so foggy after 50',
		suggest: ['brain fog causes after 50', 'brain fog and vitamin b12', 'brain fog and poor sleep', 'how to clear brain fog'],
		answer: ['It’s usually', 'fixable.'],
		cta: 'See what helps →',
		title: 'Why Is My Brain So Foggy? Brain Fog After 50 Explained',
		desc: 'Why is your brain so foggy lately? After 50 it is usually linked to fixable things like sleep, stress, B12 or thyroid. Here are the 7 common causes and what helps.',
		alt: 'A search bar typing: why is my brain so foggy after 50.',
	},
	{
		post: 'fog',
		t: 'timeline',
		kicker: 'BRAIN FOG RESET',
		head: ['YOUR DAILY PLAN TO', 'CLEAR BRAIN FOG'],
		items: [
			['8AM', 'Drink water early', 'Too little water clouds thinking'],
			['11AM', 'Walk 20 to 30 minutes', 'More blood flow to the brain'],
			['1PM', 'Eat regular meals', 'Avoid big blood sugar swings'],
			['5PM', 'Slow breathing break', 'Less stress, more room to focus'],
			['10PM', '7 to 8 hours of sleep', 'Your brain clears waste at night'],
		],
		cta: 'Read the full guide →',
		title: 'Brain Fog Reset: A Simple Daily Plan for Clearer Thinking',
		desc: 'A simple daily plan to clear brain fog: water, a walk, regular meals, a breathing break and good sleep. Save this and see the 7 common causes of brain fog after 50.',
		alt: 'Daily brain fog reset timeline.',
	},
	{
		post: 'fog',
		t: 'quote',
		quote: ['“I start a task', 'and lose the', 'thread.”'],
		attribution: '— sound familiar?',
		head: ['IT MIGHT NOT', 'BE YOUR AGE'],
		cta: '7 causes of brain fog →',
		title: 'Losing Your Train of Thought? It Might Not Be Your Age',
		desc: 'Starting a task and losing the thread is a classic sign of brain fog, and it often has a fixable cause. See the 7 most common causes after 50 and what helps.',
		alt: 'Quote: I start a task and lose the thread. It might not be your age.',
	},
	{
		post: 'fog',
		t: 'sticky',
		mode: 'check',
		noteTitle: ['Ask my doctor', 'to check:'],
		items: ['Vitamin B12', 'Thyroid', 'Blood sugar', 'My medicines'],
		banner: ['Brain fog after 50?', 'Get these checked'],
		cta: 'Why they matter →',
		title: 'Brain Fog After 50? Ask Your Doctor to Check These',
		desc: 'Low B12, thyroid problems, blood sugar swings and medicine side effects are common, fixable causes of brain fog. Ask your doctor to check them. Full guide inside.',
		alt: 'Sticky note: ask my doctor to check vitamin B12, thyroid, blood sugar, my medicines.',
	},
];

const OUT = path.join(ROOT, 'pins', 'phytomem-one', 'Phytomem One 2');

function markdown() {
	const range = (k) => {
		const idx = PINS.map((p, i) => (p.post === k ? i + 1 : 0)).filter(Boolean);
		return `${idx[0]}-${idx[idx.length - 1]}`;
	};
	let md = `# Phytomem One pins, set 2\n\nNew attention-first designs. Same rule: 32 pins, 8 per post.\n\n`;
	for (const k of Object.keys(POSTS)) md += `- Pins ${range(k)}: ${SITE}/blog/${POSTS[k].slug}/ (board: **${POSTS[k].board}**)\n`;
	md += `\nCreate the boards **Brain Health Supplements**, **Memory Tips After 50** and **Brain Fog Remedies** if you do not have them yet.\n\nPost 3 to 5 pins a day, mixing posts. Paste the alt text into Pinterest's "Alt text" field.\n`;
	PINS.forEach((p, i) => {
		const n = i + 1;
		const post = POSTS[p.post];
		md += `\n## Pin ${n} (${n}.jpg)\n\n**Title:** ${p.title}\n\n**Description:** ${p.desc} #affiliate\n\n**Alt text:** ${p.alt}\n\n**Link:** ${SITE}/blog/${post.slug}/?utm_source=pinterest&utm_medium=pin&utm_campaign=${post.slug}-v2-pin${n}\n\n**Board:** ${post.board}\n`;
	});
	return md;
}

async function main() {
	const only = process.argv.slice(2).map(Number).filter(Boolean);
	fs.mkdirSync(OUT, { recursive: true });
	await loadProduct();
	for (const [i, p] of PINS.entries()) {
		const n = i + 1;
		if (only.length && !only.includes(n)) continue;
		const body = await T_[p.t](p);
		await sharp(Buffer.from(doc(body)), { density: 72 }).jpeg({ quality: 90, mozjpeg: true }).toFile(path.join(OUT, `${n}.jpg`));
		console.log(`pin ${n} (${p.t})`);
	}
	fs.writeFileSync(path.join(OUT, 'pins.md'), markdown());
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
