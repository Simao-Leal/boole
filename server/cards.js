// Criteria library.
// A code is three digits (a, b, c), each from 1 to 5.
// A card lists several rules; a verifier built from that card secretly checks one of them.
// Texts use the placeholders {a} {b} {c}, which the client replaces with the shape icons.

const S = ['{a}', '{b}', '{c}'];
const PAIRS = [[0, 1], [0, 2], [1, 2]];
const sum = (d) => d[0] + d[1] + d[2];
const evens = (d) => d.filter((x) => x % 2 === 0).length;

const cards = [];
const add = (id, tier, en, pt, rules) => cards.push({ id, tier, title: { en, pt }, rules });
const rule = (test, en, pt) => ({ test, text: { en, pt } });

// --- Tier 1: one shape, or two shapes side by side -------------------------

for (let i = 0; i < 3; i++) {
  for (const k of [2, 3, 4]) {
    add(`cmp-${i}-${k}`, 1, `${S[i]} compared with ${k}`, `${S[i]} comparado com ${k}`, [
      rule((d) => d[i] < k, `${S[i]} is less than ${k}`, `${S[i]} é menor que ${k}`),
      rule((d) => d[i] === k, `${S[i]} is equal to ${k}`, `${S[i]} é igual a ${k}`),
      rule((d) => d[i] > k, `${S[i]} is greater than ${k}`, `${S[i]} é maior que ${k}`),
    ]);
  }
  add(`parity-${i}`, 1, `Whether ${S[i]} is even or odd`, `Se ${S[i]} é par ou ímpar`, [
    rule((d) => d[i] % 2 === 0, `${S[i]} is even`, `${S[i]} é par`),
    rule((d) => d[i] % 2 === 1, `${S[i]} is odd`, `${S[i]} é ímpar`),
  ]);
}

for (const [i, j] of PAIRS) {
  add(`pair-${i}-${j}`, 1, `${S[i]} compared with ${S[j]}`, `${S[i]} comparado com ${S[j]}`, [
    rule((d) => d[i] < d[j], `${S[i]} is less than ${S[j]}`, `${S[i]} é menor que ${S[j]}`),
    rule((d) => d[i] === d[j], `${S[i]} is equal to ${S[j]}`, `${S[i]} é igual a ${S[j]}`),
    rule((d) => d[i] > d[j], `${S[i]} is greater than ${S[j]}`, `${S[i]} é maior que ${S[j]}`),
  ]);
}

add('majority', 1, 'Even digits against odd digits', 'Algarismos pares contra ímpares', [
  rule((d) => evens(d) >= 2, 'more even digits than odd', 'mais algarismos pares do que ímpares'),
  rule((d) => evens(d) <= 1, 'more odd digits than even', 'mais algarismos ímpares do que pares'),
]);

add('sum-parity', 1, 'Whether the sum is even or odd', 'Se a soma é par ou ímpar', [
  rule((d) => sum(d) % 2 === 0, 'the sum of the digits is even', 'a soma dos algarismos é par'),
  rule((d) => sum(d) % 2 === 1, 'the sum of the digits is odd', 'a soma dos algarismos é ímpar'),
]);

// --- Tier 2: counting and adding -------------------------------------------

add('even-count', 2, 'How many digits are even', 'Quantos algarismos são pares', [
  rule((d) => evens(d) === 0, 'no digit is even', 'nenhum algarismo é par'),
  rule((d) => evens(d) === 1, 'exactly one digit is even', 'exatamente um algarismo é par'),
  rule((d) => evens(d) === 2, 'exactly two digits are even', 'exatamente dois algarismos são pares'),
  rule((d) => evens(d) === 3, 'all three digits are even', 'os três algarismos são pares'),
]);

for (const k of [8, 10]) {
  add(`sum-cmp-${k}`, 2, `The sum compared with ${k}`, `A soma comparada com ${k}`, [
    rule((d) => sum(d) < k, `the sum of the digits is less than ${k}`, `a soma dos algarismos é menor que ${k}`),
    rule((d) => sum(d) === k, `the sum of the digits is equal to ${k}`, `a soma dos algarismos é igual a ${k}`),
    rule((d) => sum(d) > k, `the sum of the digits is greater than ${k}`, `a soma dos algarismos é maior que ${k}`),
  ]);
}

for (const k of [3, 4, 5]) {
  add(`sum-div-${k}`, 2, `Whether the sum is a multiple of ${k}`, `Se a soma é múltiplo de ${k}`, [
    rule((d) => sum(d) % k === 0, `the sum of the digits is a multiple of ${k}`, `a soma dos algarismos é múltiplo de ${k}`),
    rule((d) => sum(d) % k !== 0, `the sum of the digits is not a multiple of ${k}`, `a soma dos algarismos não é múltiplo de ${k}`),
  ]);
}

for (const [i, j] of PAIRS) {
  const t = `${S[i]} + ${S[j]}`;
  add(`pair-sum-${i}-${j}`, 2, `${t} compared with 6`, `${t} comparado com 6`, [
    rule((d) => d[i] + d[j] < 6, `${t} is less than 6`, `${t} é menor que 6`),
    rule((d) => d[i] + d[j] === 6, `${t} is equal to 6`, `${t} é igual a 6`),
    rule((d) => d[i] + d[j] > 6, `${t} is greater than 6`, `${t} é maior que 6`),
  ]);
}

for (const k of [1, 3, 5]) {
  const n = (d) => d.filter((x) => x === k).length;
  add(`count-${k}`, 2, `How often the digit ${k} appears`, `Quantas vezes aparece o algarismo ${k}`, [
    rule((d) => n(d) === 0, `the digit ${k} does not appear`, `o algarismo ${k} não aparece`),
    rule((d) => n(d) === 1, `the digit ${k} appears exactly once`, `o algarismo ${k} aparece exatamente uma vez`),
    rule((d) => n(d) >= 2, `the digit ${k} appears more than once`, `o algarismo ${k} aparece mais de uma vez`),
  ]);
}

add('repeats', 2, 'Whether digits repeat', 'Se há algarismos repetidos', [
  rule((d) => new Set(d).size === 3, 'all three digits are different', 'os três algarismos são diferentes'),
  rule((d) => new Set(d).size === 2, 'exactly two digits are equal', 'exatamente dois algarismos são iguais'),
  rule((d) => new Set(d).size === 1, 'all three digits are equal', 'os três algarismos são iguais'),
]);

const extreme = (id, en, pt, wins, enRule, ptRule, enNone, ptNone) => {
  const lone = (d, i) => d.every((x, j) => j === i || wins(d[i], x));
  add(id, 2, en, pt, [
    ...[0, 1, 2].map((i) => rule((d) => lone(d, i), `${S[i]} ${enRule}`, `${S[i]} ${ptRule}`)),
    rule((d) => ![0, 1, 2].some((i) => lone(d, i)), enNone, ptNone),
  ]);
};
extreme('smallest', 'Which shape is the smallest', 'Qual é a forma mais pequena', (x, y) => x < y,
  'is smaller than both others', 'é menor que as outras duas',
  'no shape is smaller than both others', 'nenhuma forma é menor que as outras duas');
extreme('largest', 'Which shape is the largest', 'Qual é a forma maior', (x, y) => x > y,
  'is greater than both others', 'é maior que as outras duas',
  'no shape is greater than both others', 'nenhuma forma é maior que as outras duas');

// --- Tier 3: order, spread, and cards that hide which shape they look at ---

add('order', 3, 'The order of the three digits', 'A ordem dos três algarismos', [
  rule((d) => d[0] < d[1] && d[1] < d[2], '{a} < {b} < {c}', '{a} < {b} < {c}'),
  rule((d) => d[0] > d[1] && d[1] > d[2], '{a} > {b} > {c}', '{a} > {b} > {c}'),
  rule((d) => !(d[0] < d[1] && d[1] < d[2]) && !(d[0] > d[1] && d[1] > d[2]),
    'neither of those orders', 'nenhuma dessas ordens'),
]);

const spread = (d) => Math.max(...d) - Math.min(...d);
add('spread', 3, 'The gap between the largest and smallest digit', 'A distância entre o maior e o menor algarismo', [
  rule((d) => spread(d) < 2, 'largest minus smallest is less than 2', 'o maior menos o menor é menor que 2'),
  rule((d) => spread(d) === 2, 'largest minus smallest is equal to 2', 'o maior menos o menor é igual a 2'),
  rule((d) => spread(d) > 2, 'largest minus smallest is greater than 2', 'o maior menos o menor é maior que 2'),
]);

const oneShape = (id, en, pt, test, enRule, ptRule) =>
  add(id, 3, en, pt, [0, 1, 2].map((i) => rule((d) => test(d[i]), `${S[i]} ${enRule}`, `${S[i]} ${ptRule}`)));
oneShape('one-even', 'One particular shape is even', 'Uma certa forma é par', (x) => x % 2 === 0, 'is even', 'é par');
oneShape('one-odd', 'One particular shape is odd', 'Uma certa forma é ímpar', (x) => x % 2 === 1, 'is odd', 'é ímpar');
oneShape('one-big', 'One particular shape is greater than 3', 'Uma certa forma é maior que 3', (x) => x > 3, 'is greater than 3', 'é maior que 3');
oneShape('one-small', 'One particular shape is less than 3', 'Uma certa forma é menor que 3', (x) => x < 3, 'is less than 3', 'é menor que 3');
oneShape('one-is-1', 'One particular shape is 1', 'Uma certa forma é 1', (x) => x === 1, 'is equal to 1', 'é igual a 1');
oneShape('one-is-5', 'One particular shape is 5', 'Uma certa forma é 5', (x) => x === 5, 'is equal to 5', 'é igual a 5');

add('one-pair-equal', 3, 'One particular pair of shapes is equal', 'Um certo par de formas é igual',
  PAIRS.map(([i, j]) => rule((d) => d[i] === d[j], `${S[i]} is equal to ${S[j]}`, `${S[i]} é igual a ${S[j]}`)));

for (let k = 0; k < 3; k++) {
  const [i, j] = [0, 1, 2].filter((x) => x !== k);
  const t = `${S[i]} + ${S[j]}`;
  add(`two-vs-one-${k}`, 3, `${t} compared with ${S[k]}`, `${t} comparado com ${S[k]}`, [
    rule((d) => d[i] + d[j] < d[k], `${t} is less than ${S[k]}`, `${t} é menor que ${S[k]}`),
    rule((d) => d[i] + d[j] === d[k], `${t} is equal to ${S[k]}`, `${t} é igual a ${S[k]}`),
    rule((d) => d[i] + d[j] > d[k], `${t} is greater than ${S[k]}`, `${t} é maior que ${S[k]}`),
  ]);
}

// All 125 codes, and for every rule the list of codes it accepts.
export const CODES = [];
for (let a = 1; a <= 5; a++) for (let b = 1; b <= 5; b++) for (let c = 1; c <= 5; c++) CODES.push([a, b, c]);

for (const card of cards) {
  for (const r of card.rules) r.mask = CODES.map((code) => r.test(code));
}

export const CARDS = cards;
