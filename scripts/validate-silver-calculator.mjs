import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const calculatorScript = readFileSync(new URL('../assets/dist/js/alloy-calculator.js', import.meta.url), 'utf8');
const row = (grade, purityPercent, externalSpotPercent) => ({ grade, purityPercent, externalSpotPercent });
const fine = row('Fine', 0.999, 0.8);
const sterling = row('Sterling', 0.925, 0.7);
const flatware = row('Flatware', 0.925, 0.5);
const coin = row('Coin Silver', 0.9, 0.6);
const silver = row('Silver', 0.8, 0.55);

async function loadCalculator(payoutRows, silverPresets = true) {
	const fields = {
		'.js-alloy-calculator-display-price': {},
		'.js-alloy-calculator-purity': {},
		'.js-alloy-calculator-weight-unit': { value: 'grams' },
		'.js-alloy-calculator-weight': { value: '10' },
		'.js-alloy-calculator-market-value': {},
		'.js-alloy-calculator-pawn-value': {},
		'.js-alloy-calculator-alloy-value': {},
	};
	const container = {
		dataset: {
			basePrice: '2',
			defaultPurity: '0.999',
			metal: 'silver',
			...(silverPresets ? { silverPresets: 'true' } : {}),
		},
		querySelector: (selector) => fields[selector] || null,
		closest: () => null,
	};
	const handlers = {};
	runInNewContext(calculatorScript, {
		document: {
			readyState: 'complete',
			querySelectorAll: (selector) => selector === '.js-alloy-calculator' ? [container] : [],
			addEventListener: (type, listener) => { handlers[type] = listener; },
		},
		window: { alloyMetalPriceApi: { ajaxUrl: '/ajax' } },
		URLSearchParams,
		fetch: async (_url, { body }) => {
			const params = new URLSearchParams(body);
			assert.equal(params.get('metal'), 'silver');
			assert.equal(params.get('includePayoutTable'), '1');
			return { json: async () => ({ success: true, data: { pricePerGram: 3, payoutRows } }) };
		},
	});

	await new Promise(setImmediate);
	assert.equal(fields['.js-alloy-calculator-display-price'].textContent, silverPresets ? '93.31' : '3.00');
	assert.equal(container.dataset.basePrice, '3');
	assert.equal(fields['.js-alloy-calculator-weight-unit'].value, 'grams');
	assert.equal(fields['.js-alloy-calculator-purity'].value, '0.999');

	return function calculate(purity, unit = 'grams') {
		fields['.js-alloy-calculator-purity'].value = purity;
		fields['.js-alloy-calculator-weight-unit'].value = unit;
		const button = { closest: (selector) => selector === '.js-alloy-calculator' ? container : null };
		handlers.click({
			target: { closest: (selector) => selector === '.js-alloy-calculator-calculate' ? button : null },
			preventDefault() {},
		});
		return ['market', 'pawn', 'alloy'].map((output) =>
			fields[`.js-alloy-calculator-${output}-value`].textContent
		);
	};
}

for (const payoutRows of [[flatware, sterling], [sterling, flatware]]) {
	const calculate = await loadCalculator([fine, ...payoutRows]);
	assert.deepEqual(calculate('0.999'), ['$29.97', '$11.99', '$23.98']);
	assert.deepEqual(calculate('0.925'), ['$27.75', '$11.10', '$19.43']);
	assert.deepEqual(calculate('0.925', 'ounces'), ['$863.12', '$345.25', '$604.19']);
	assert.deepEqual(calculate('0.925', 'pennyweight'), ['$43.16', '$17.26', '$30.21']);
	assert.deepEqual(calculate('0.900'), ['$27.00', '$10.80', 'Unavailable']);
	assert.deepEqual(calculate('0.800'), ['$24.00', '$9.60', 'Unavailable']);
}

for (const payoutRows of [[flatware], [flatware, row('Sterling', 0.925, null)], [flatware, row('Sterling', 0.924, 0.7)]]) {
	const calculate = await loadCalculator(payoutRows);
	assert.deepEqual(calculate('0.925'), ['$27.75', '$11.10', 'Unavailable']);
}

const calculateFutureGrades = await loadCalculator([coin, silver]);
assert.deepEqual(calculateFutureGrades('0.900'), ['$27.00', '$10.80', '$16.20']);
assert.deepEqual(calculateFutureGrades('0.800'), ['$24.00', '$9.60', '$13.20']);

const calculateAmbiguousGrade = await loadCalculator([coin, row('Another grade', 0.9, 0.5)]);
assert.deepEqual(calculateAmbiguousGrade('0.900'), ['$27.00', '$10.80', 'Unavailable']);

const calculatePremiumPayout = await loadCalculator([row('Sterling', 0.925, 1.1)]);
assert.deepEqual(calculatePremiumPayout('0.925'), ['$27.75', '$11.10', '$30.53']);

const calculateLegacy = await loadCalculator([flatware, sterling], false);
assert.deepEqual(calculateLegacy('0.925'), ['$27.75', '$11.10', '$13.88']);

console.log('Silver calculator hydration and payout fixtures passed.');
