const rates = {
  Dhaka: { standard: 80, express: 130, economy: 50 },
  Chattogram: { standard: 120, express: 190, economy: 90 },
  Sylhet: { standard: 130, express: 210, economy: 95 },
  Rajshahi: { standard: 120, express: 190, economy: 90 },
  Khulna: { standard: 120, express: 190, economy: 90 },
  Barishal: { standard: 130, express: 210, economy: 100 },
  Rangpur: { standard: 130, express: 210, economy: 100 },
  Other: { standard: 150, express: 240, economy: 120 }
};

export function getShippingOptions(city = 'Dhaka') {
  const selected = rates[city] || rates.Other;
  return [
    { id: 'standard', name: 'Standard delivery', cost: selected.standard, eta: city === 'Dhaka' ? '2–3 business days' : '3–5 business days', insurance_available: true, insurance_fee: 90 },
    { id: 'express', name: 'Express courier', cost: selected.express, eta: city === 'Dhaka' ? '1–2 business days' : '2–3 business days', insurance_available: true, insurance_fee: 90 },
    { id: 'economy', name: 'Economy post', cost: selected.economy, eta: city === 'Dhaka' ? '3–5 business days' : '4–7 business days', insurance_available: false, insurance_fee: 0 }
  ];
}
