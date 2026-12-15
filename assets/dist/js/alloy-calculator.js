(function () {
	const metalPriceRequests = {};

	function toCurrency(value) {
		const amount = Number.isFinite(value) ? value : 0;

		return new Intl.NumberFormat('en-US', {
			style: 'currency',
			currency: 'USD',
			minimumFractionDigits: 2,
			maximumFractionDigits: 2,
		}).format(amount);
	}

	function convertWeightToGrams(weight, unit) {
		switch (unit) {
			case 'ounces':
				return weight * 31.1035;
			case 'pennyweight':
				return weight * 1.55517384;
			case 'grams':
			default:
				return weight;
		}
	}

	function formatNumber(value) {
		const amount = Number.isFinite(value) ? value : 0;

		return (Math.round(amount * 100) / 100).toFixed(2);
	}

	function formatPlainNumber(value, decimals) {
		const amount = Number.isFinite(value) ? value : 0;
		const precision = Number.isFinite(decimals) ? decimals : 2;

		return (Math.round(amount * Math.pow(10, precision)) / Math.pow(10, precision)).toFixed(
			precision,
		);
	}

	function fetchCalculatorPrice(metal, includePayoutTable) {
		const normalizedMetal = metal || 'gold';
		const requestKey = normalizedMetal + ':' + (includePayoutTable ? 'payout' : 'price');

		if (!window.alloyMetalPriceApi || !window.alloyMetalPriceApi.ajaxUrl) {
			return Promise.resolve(null);
		}

		if (metalPriceRequests[requestKey]) {
			return metalPriceRequests[requestKey];
		}

		const body = new URLSearchParams({
			action: 'alloy_metal_price_api_refresh_calculator_price',
			nonce: window.alloyMetalPriceApi.refreshNonce || '',
			metal: normalizedMetal,
		});

		if (includePayoutTable) {
			body.set('includePayoutTable', '1');
		}

		metalPriceRequests[requestKey] = fetch(window.alloyMetalPriceApi.ajaxUrl, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
			},
			body: body.toString(),
		})
			.then(function (response) {
				return response.json();
			})
			.then(function (payload) {
				if (!payload || !payload.success || !payload.data) {
					return null;
				}

				return payload.data;
			})
			.catch(function () {
				return null;
			});

		return metalPriceRequests[requestKey];
	}

	function updateLayoutPriceDisplays(container, pricePerGram) {
		const layout = container.closest('.alloy-calculator-layout-shell');

		if (!layout) {
			return;
		}

		layout.querySelectorAll('.js-alloy-metal-price-per-gram').forEach(function (field) {
			const multiplier = parseFloat(field.dataset.purityMultiplier || '1');
			const safeMultiplier = Number.isFinite(multiplier) ? multiplier : 1;

			field.textContent = toCurrency(pricePerGram * safeMultiplier);
		});

		layout.querySelectorAll('.js-alloy-metal-price-per-ounce').forEach(function (field) {
			const multiplier = parseFloat(field.dataset.purityMultiplier || '1');
			const safeMultiplier = Number.isFinite(multiplier) ? multiplier : 1;

			field.textContent = toCurrency(pricePerGram * safeMultiplier * 31.1035);
		});

		layout.querySelectorAll('.js-alloy-metal-price-per-kilo').forEach(function (field) {
			const multiplier = parseFloat(field.dataset.purityMultiplier || '1');
			const safeMultiplier = Number.isFinite(multiplier) ? multiplier : 1;

			field.textContent = toCurrency(pricePerGram * safeMultiplier * 1000);
		});
	}

	function updateCalculatorPrice(container, priceData) {
		if (!priceData || !Number.isFinite(parseFloat(priceData.pricePerGram))) {
			return;
		}

		const pricePerGram = parseFloat(priceData.pricePerGram);
		const displayPrice = container.querySelector('.js-alloy-calculator-display-price');

		container.dataset.basePrice = String(pricePerGram);

		if (displayPrice) {
			const spotPrice = container.dataset.silverPresets === 'true'
				? convertWeightToGrams(pricePerGram, 'ounces')
				: pricePerGram;

			displayPrice.textContent = formatNumber(spotPrice);
		}

		updateLayoutPriceDisplays(container, pricePerGram);
	}

	function updateCalculatorPayoutRows(container, priceData) {
		const payoutRows = priceData && Array.isArray(priceData.payoutRows) ? priceData.payoutRows : [];

		container.dataset.payoutRows = JSON.stringify(payoutRows);
	}

	function stabilizeLivePriceField(field) {
		if (!field) {
			return;
		}

		field.style.fontVariantNumeric = 'tabular-nums';
		field.style.minWidth = field.closest('td') ? '8ch' : field.style.minWidth || '7ch';
		field.style.display = 'inline-block';
		field.dataset.alloyLivePriceStable = 'true';
	}

	function updateLivePriceElements(root, priceData) {
		if (!priceData || !Number.isFinite(parseFloat(priceData.pricePerGram))) {
			return;
		}

		const pricePerGram = parseFloat(priceData.pricePerGram);
		const metal = priceData.metal || 'gold';
		const scope = root || document;

		scope
			.querySelectorAll('.js-alloy-live-price[data-metal="' + metal + '"]')
			.forEach(function (field) {
				stabilizeLivePriceField(field);

				const factor = parseFloat(field.dataset.priceFactor || '1');
				const safeFactor = Number.isFinite(factor) ? factor : 1;
				const decimals = parseInt(field.dataset.decimals || '2', 10);
				const format = field.dataset.priceFormat || 'currency';
				const value = pricePerGram * safeFactor;

				field.textContent =
					format === 'number' ? formatPlainNumber(value, decimals) : toCurrency(value);
			});

		scope
			.querySelectorAll('.js-alloy-live-spot-ounce[data-metal="' + metal + '"]')
			.forEach(function (container) {
				container.dataset.spotOunce = formatPlainNumber(pricePerGram * 31.1035, 2);
				calculateBudgetBuyWidget(container);
			});
	}

	function hydrateLivePrices() {
		const metals = {};

		document.querySelectorAll('.js-alloy-live-price[data-metal]').forEach(function (field) {
			stabilizeLivePriceField(field);
			metals[field.dataset.metal || 'gold'] = true;
		});

		document.querySelectorAll('.js-alloy-live-spot-ounce[data-metal]').forEach(function (field) {
			metals[field.dataset.metal || 'gold'] = true;
		});

		Object.keys(metals).forEach(function (metal) {
			fetchCalculatorPrice(metal, false).then(function (priceData) {
				updateLivePriceElements(document, priceData);
			});
		});
	}

	function hydrateCalculatorPrice(container) {
		const metal = container.dataset.metal || 'gold';

		fetchCalculatorPrice(metal, true).then(function (priceData) {
			updateCalculatorPrice(container, priceData);
			updateCalculatorPayoutRows(container, priceData);
		});
	}

	function getStoneDeduction(weightInGrams, stoneMaterial) {
		if (stoneMaterial === 'none') {
			return 0;
		}

		const percentage = 0.2;
		const minimumDeduction = 0.5;
		const maximumDeduction = 3;

		return Math.max(
			minimumDeduction,
			Math.min(weightInGrams * percentage, maximumDeduction),
		);
	}

	function closeTooltip(container) {
		const button = container.querySelector('.js-alloy-calculator-tooltip-button');
		const tooltip = container.querySelector('.js-alloy-calculator-tooltip');

		if (!button || !tooltip) {
			return;
		}

		tooltip.classList.add('aur:hidden');
		button.setAttribute('aria-expanded', 'false');
	}

	function openTooltip(container) {
		const button = container.querySelector('.js-alloy-calculator-tooltip-button');
		const tooltip = container.querySelector('.js-alloy-calculator-tooltip');

		if (!button || !tooltip) {
			return;
		}

		tooltip.classList.remove('aur:hidden');
		button.setAttribute('aria-expanded', 'true');
	}

	function toggleTooltip(container) {
		const tooltip = container.querySelector('.js-alloy-calculator-tooltip');

		if (!tooltip) {
			return;
		}

		if (tooltip.classList.contains('aur:hidden')) {
			openTooltip(container);
			return;
		}

		closeTooltip(container);
	}

	function normalizeGrade(value) {
		const grade = String(value || '')
			.trim()
			.toUpperCase()
			.replace(/\s+/g, '');

		if (/^\d+$/.test(grade)) {
			return grade + 'K';
		}

		return grade;
	}

	function getPayoutRows(container) {
		try {
			const rows = JSON.parse(container.dataset.payoutRows || '[]');

			return Array.isArray(rows) ? rows : [];
		} catch (error) {
			return [];
		}
	}

	function findPayoutRate(container, metal, purityRaw, purity) {
		const rows = getPayoutRows(container);

		if (!rows.length) {
			return null;
		}

		if (container.dataset.silverPresets === 'true') {
			// Fine and Sterling have known grade names. Future .900/.800
			// rows can match by purity when the feed has exactly one candidate.
			const requiredGrade = { 0.999: 'FINE', 0.925: 'STERLING' }[purity];
			const matches = rows.filter(function (row) {
				return row.purityPercent === purity &&
					(!requiredGrade || normalizeGrade(row.grade) === requiredGrade);
			});
			const rate = matches.length === 1 ? matches[0].externalSpotPercent : null;

			return Number.isFinite(rate) && rate >= 0 ? rate : null;
		}

		if (metal === 'gold') {
			const targetGrade = normalizeGrade(Number.isFinite(purityRaw) ? purityRaw : 24);
			const gradeMatch = rows.find(function (row) {
				return normalizeGrade(row.grade) === targetGrade;
			});

			if (gradeMatch && Number.isFinite(parseFloat(gradeMatch.externalSpotPercent))) {
				return parseFloat(gradeMatch.externalSpotPercent);
			}
		}

		const tolerance = metal === 'gold' ? 0.0001 : 0.0006;
		const purityMatch = rows.find(function (row) {
			const rowPurity = parseFloat(row.purityPercent);

			return Number.isFinite(rowPurity) && Math.abs(rowPurity - purity) <= tolerance;
		});

		if (!purityMatch || !Number.isFinite(parseFloat(purityMatch.externalSpotPercent))) {
			return null;
		}

		return parseFloat(purityMatch.externalSpotPercent);
	}

	function revealCalculatorResults(container) {
		const results = container.querySelector('.js-alloy-calculator-results');
		const cta = container.querySelector('.js-alloy-calculator-cta');

		if (results) {
			results.classList.remove('alloy-calculator-results-hidden');
			results.classList.remove('aur:hidden');
			results.classList.add('aur:grid');
		}

		if (cta) {
			cta.classList.remove('alloy-calculator-results-hidden');
			cta.classList.remove('aur:hidden');
		}
	}

	function hideCalculatorResults(container) {
		const results = container.querySelector('.js-alloy-calculator-results');
		const cta = container.querySelector('.js-alloy-calculator-cta');

		if (results) {
			results.classList.add('alloy-calculator-results-hidden');
			results.classList.add('aur:hidden');
			results.classList.remove('aur:grid');
		}

		if (cta) {
			cta.classList.add('alloy-calculator-results-hidden');
			cta.classList.add('aur:hidden');
		}
	}

	function calculate(container, revealResults) {
		const pricePerGram = parseFloat(container.dataset.basePrice || '0');
		const metal = container.dataset.metal || 'gold';
		const isClassRing = container.dataset.classring === 'true';
		const purityField = container.querySelector('.js-alloy-calculator-purity');
		const stoneField = container.querySelector('.js-alloy-calculator-stone');
		const weightUnitSelect = container.querySelector('.js-alloy-calculator-weight-unit');
		const weightInput = container.querySelector('.js-alloy-calculator-weight');
		const marketValue = container.querySelector('.js-alloy-calculator-market-value');
		const pawnValue = container.querySelector('.js-alloy-calculator-pawn-value');
		const alloyValue = container.querySelector('.js-alloy-calculator-alloy-value');
		const metaValue = container.querySelector('.js-alloy-calculator-meta');

		const purityRaw = parseFloat(purityField ? purityField.value : '0');
		const weight = parseFloat(weightInput ? weightInput.value : '0');
		const weightUnit = weightUnitSelect ? weightUnitSelect.value : 'grams';
		const totalWeightInGrams = convertWeightToGrams(
			Number.isFinite(weight) ? weight : 0,
			weightUnit,
		);
		const stoneMaterial = stoneField ? stoneField.value : 'none';
		const stoneDeduction = isClassRing
			? getStoneDeduction(totalWeightInGrams, stoneMaterial)
			: 0;
		const weightInGrams = Math.max(totalWeightInGrams - stoneDeduction, 0);
		const purity =
			metal === 'gold'
				? (Number.isFinite(purityRaw) ? purityRaw : 24) / 24
				: Math.min(1, Math.max(0, Number.isFinite(purityRaw) ? purityRaw : 0.9999));
		const totalValue = pricePerGram * purity * weightInGrams;
		const currentMarketValue = totalValue;
		const averagePawnShopOffer = totalValue * 0.4;
		const alloyOfferRate = findPayoutRate(container, metal, purityRaw, purity);
		const alloyEstimatedOffer =
			null === alloyOfferRate ? null : totalValue * alloyOfferRate;

		if (marketValue) {
			marketValue.textContent = toCurrency(currentMarketValue);
		}

		if (pawnValue) {
			pawnValue.textContent = toCurrency(averagePawnShopOffer);
		}

		if (alloyValue) {
			alloyValue.textContent =
				null === alloyEstimatedOffer ? 'Unavailable' : toCurrency(alloyEstimatedOffer);
		}

		if (metaValue) {
			metaValue.textContent =
				'Assumed stone deduction: ' +
				formatNumber(stoneDeduction) +
				' g • Metal-only: ' +
				formatNumber(weightInGrams) +
				' g';
		}

		if (revealResults) {
			revealCalculatorResults(container);
		}
	}

	function refreshOfferCard(card) {
		const purity = card.dataset.purity || '24';
		const button = card.querySelector('.js-metal-offer-card-refresh');
		const spot = card.querySelector('.js-metal-offer-card-spot');
		const pawn = card.querySelector('.js-metal-offer-card-pawn');
		const alloy = card.querySelector('.js-metal-offer-card-alloy');

		if (!window.alloyMetalPriceApi || !window.alloyMetalPriceApi.ajaxUrl) {
			return;
		}

		if (button) {
			button.disabled = true;
		}

		const body = new URLSearchParams({
			action: 'alloy_metal_price_api_refresh_offer_card',
			nonce: window.alloyMetalPriceApi.refreshNonce || '',
			purity,
		});

		fetch(window.alloyMetalPriceApi.ajaxUrl, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
			},
			body: body.toString(),
		})
			.then(function (response) {
				return response.json();
			})
			.then(function (payload) {
				if (!payload || !payload.success || !payload.data) {
					return;
				}

				if (spot) {
					spot.textContent = payload.data.spot || 'Unavailable';
				}

				if (pawn) {
					pawn.textContent = payload.data.pawn || 'Unavailable';
				}

				if (alloy) {
					alloy.textContent = payload.data.alloy || 'Unavailable';
				}
			})
			.finally(function () {
				if (button) {
					button.disabled = false;
				}
			});
	}

	function updateConversionDisplays(container) {
		const hardCost = container.querySelector('.js-conversion-hard-cost');
		const hardCostDisplay = container.querySelector('.js-conversion-hard-cost-display');
		const profitMargin = container.querySelector('.js-conversion-profit-margin');
		const profitMarginDisplay = container.querySelector('.js-conversion-profit-margin-display');

		if (hardCost && hardCostDisplay) {
			hardCostDisplay.textContent = hardCost.value;
		}

		if (profitMargin && profitMarginDisplay) {
			profitMarginDisplay.textContent = profitMargin.value;
		}
	}

	function calculateConversionRate(container) {
		const saleAmountField = container.querySelector('.js-conversion-sale-amount');
		const hardCostField = container.querySelector('.js-conversion-hard-cost');
		const profitMarginField = container.querySelector('.js-conversion-profit-margin');
		const result = container.querySelector('.js-conversion-rate-result');

		const saleAmount = parseFloat(saleAmountField ? saleAmountField.value : '0');
		const hardCost = parseFloat(hardCostField ? hardCostField.value : '0');
		const profitMargin = parseFloat(profitMarginField ? profitMarginField.value : '0') / 100;
		const affiliateCommissionRate = 0.1;
		const safeSaleAmount = Number.isFinite(saleAmount) ? saleAmount : 0;
		const safeHardCost = Number.isFinite(hardCost) ? hardCost : 0;
		const safeProfitMargin = Number.isFinite(profitMargin) ? profitMargin : 0;
		const profitPerSale = safeSaleAmount * safeProfitMargin;
		const affiliateCommission = affiliateCommissionRate * profitPerSale;
		const totalCostPerLead = safeHardCost + affiliateCommission;
		const requiredConversionRate = profitPerSale > 0 ? totalCostPerLead / profitPerSale : 0;
		const totalProfit = profitPerSale * requiredConversionRate - totalCostPerLead;

		if (!result) {
			return;
		}

		result.innerHTML = [
			'<div><strong>Sale Amount:</strong> ' + toCurrency(safeSaleAmount) + '</div>',
			'<div><strong>Required Conversion Rate:</strong> ' +
				(requiredConversionRate * 100).toFixed(2) +
				'%</div>',
			'<div><strong>Profit per Sale:</strong> ' + toCurrency(profitPerSale) + '</div>',
			'<div><strong>Internal Hard Cost:</strong> ' + toCurrency(safeHardCost) + '</div>',
			'<div><strong>Affiliate Commission per Sale:</strong> ' +
				toCurrency(affiliateCommission) +
				'</div>',
			'<div><strong>Total Cost per Lead:</strong> ' + toCurrency(totalCostPerLead) + '</div>',
			'<div><strong>Total Profit:</strong> ' + toCurrency(totalProfit) + '</div>',
		].join('');
	}

	function calculateBudgetBuyWidget(container) {
		const premiumField = container.querySelector('.js-metal-budget-buy-premium');
		const output = container.querySelector('.js-metal-budget-buy-output');
		const budget = parseFloat(container.dataset.budget || '0');
		const spotPerOunce = parseFloat(container.dataset.spotOunce || '0');
		const premium = parseFloat(premiumField ? premiumField.value : '0');
		const safeBudget = Number.isFinite(budget) ? budget : 0;
		const safeSpotPerOunce = Number.isFinite(spotPerOunce) ? spotPerOunce : 0;
		const safePremium = Number.isFinite(premium) ? premium : 0;
		const denominator = safeSpotPerOunce * (1 + safePremium / 100);
		const ounces = denominator > 0 ? safeBudget / denominator : null;

		if (!output) {
			return;
		}

		output.textContent = Number.isFinite(ounces) ? ounces.toFixed(3) : '--';
	}

	function initialize(container) {
		const purityField = container.querySelector('.js-alloy-calculator-purity');
		const defaultPurity = container.dataset.defaultPurity;

		if (purityField && defaultPurity) {
			purityField.value = defaultPurity;
		}

		closeTooltip(container);
		hideCalculatorResults(container);
		hydrateCalculatorPrice(container);
	}

	function initializeConversionCalculator(container) {
		updateConversionDisplays(container);
	}

	function initializeBudgetBuyWidget(container) {
		calculateBudgetBuyWidget(container);
	}

	function initializeOfferCard(card) {
		const button = card.querySelector('.js-metal-offer-card-refresh');

		if (button) {
			button.addEventListener('click', function () {
				refreshOfferCard(card);
			});
		}

		refreshOfferCard(card);
	}

	function initializeAlloyMetalPriceApi() {
		hydrateLivePrices();

		document.querySelectorAll('.js-alloy-calculator').forEach(function (container) {
			initialize(container);
		});

		document.querySelectorAll('.js-metal-offer-card').forEach(function (card) {
			initializeOfferCard(card);
		});

		document.querySelectorAll('.js-conversion-rate-calculator').forEach(function (container) {
			initializeConversionCalculator(container);
		});

		document.querySelectorAll('.js-metal-budget-buy-widget').forEach(function (container) {
			initializeBudgetBuyWidget(container);
		});
	}

	document.addEventListener('submit', function (event) {
		const form = event.target.closest('.js-alloy-calculator-form');

		if (form) {
			event.preventDefault();

			return;
		}

		const conversionForm = event.target.closest('.js-conversion-rate-calculator-form');

		if (!conversionForm) {
			return;
		}

		event.preventDefault();

		const conversionContainer = conversionForm.closest('.js-conversion-rate-calculator');

		if (conversionContainer) {
			calculateConversionRate(conversionContainer);
		}
	});

	document.addEventListener('click', function (event) {
		const calculateButton = event.target.closest('.js-alloy-calculator-calculate');

		if (calculateButton) {
			event.preventDefault();

			const container = calculateButton.closest('.js-alloy-calculator');

			if (container) {
				calculate(container, true);
			}

			return;
		}

		const tooltipButton = event.target.closest('.js-alloy-calculator-tooltip-button');

		if (tooltipButton) {
			event.preventDefault();

			const container = tooltipButton.closest('.js-alloy-calculator');

			if (container) {
				toggleTooltip(container);
			}

			return;
		}

		const conversionButton = event.target.closest('.js-conversion-rate-calculate');

		if (conversionButton) {
			event.preventDefault();

			const conversionContainer = conversionButton.closest('.js-conversion-rate-calculator');

			if (conversionContainer) {
				calculateConversionRate(conversionContainer);
			}

			return;
		}

		const refreshButton = event.target.closest('.js-metal-offer-card-refresh');

		if (!refreshButton) {
			document.querySelectorAll('.js-alloy-calculator').forEach(function (container) {
				if (!container.contains(event.target)) {
					closeTooltip(container);
				}
			});

			return;
		}

		const card = refreshButton.closest('.js-metal-offer-card');

		if (card) {
			refreshOfferCard(card);
		}
	});

	document.addEventListener('input', function (event) {
		const conversionField = event.target.closest(
			'.js-conversion-hard-cost, .js-conversion-profit-margin',
		);

		if (conversionField) {
			const conversionContainer = conversionField.closest('.js-conversion-rate-calculator');

			if (conversionContainer) {
				updateConversionDisplays(conversionContainer);
			}

			return;
		}

		const budgetBuyField = event.target.closest('.js-metal-budget-buy-premium');

		if (budgetBuyField) {
			const budgetBuyContainer = budgetBuyField.closest('.js-metal-budget-buy-widget');

			if (budgetBuyContainer) {
				calculateBudgetBuyWidget(budgetBuyContainer);
			}

			return;
		}
	});

	document.addEventListener('keydown', function (event) {
		if (event.key !== 'Escape') {
			return;
		}

		document.querySelectorAll('.js-alloy-calculator').forEach(function (container) {
			closeTooltip(container);
		});
	});

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', initializeAlloyMetalPriceApi);
	} else {
		initializeAlloyMetalPriceApi();
	}
})();
