/** 5x7 pixel font. Five column bytes per glyph, bit 0 is the top row. */
export const GLYPH_W = 5;
export const GLYPH_H = 8;

const ASCII = // ' ' to 'Z'
  '000000000000005f00000007000700147f147f14242a7f2a12231308646236495620500008070300001c2241000041221c00'
  + '2a1c7f1c2a08083e08080080703000080808080800006060002010080402'
  + '3e5149453e00427f400072494949462141494d331814127f1027454545393c4a49493141211109073649494936464949291e'
  + '0000140000004034000000081422411414141414004122140802015909063e415d594e'
  + '7c1211127c7f494949363e414141227f4141413e7f494949417f090909013e414151737f0808087f00417f41002040413f01'
  + '7f081422417f404040407f021c027f7f0408107f3e4141413e7f090909063e4151215e7f09192946264949493203017f0103'
  + '3f4040403f1f2040201f3f4038403f631408146303047804036159494d43';

const ARROWS: Record<string, string> = {
  '↑': '04027f0204', '↓': '10207f2010', '→': '08082a1c08', '←': '081c2a0808',
};

export const GLYPHS = new Map<string, number[]>();

const columns = (hex: string) => Array.from({ length: GLYPH_W }, (_, i) => parseInt(hex.slice(i * 2, i * 2 + 2), 16));

for (let i = 0; i * 10 < ASCII.length; i++) {
  GLYPHS.set(String.fromCharCode(32 + i), columns(ASCII.slice(i * 10, i * 10 + 10)));
}
for (const [ch, hex] of Object.entries(ARROWS)) GLYPHS.set(ch, columns(hex));

export const textWidth = (text: string, scale = 1) => (text.length * (GLYPH_W + 1) - 1) * scale;
