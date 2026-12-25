export const createCommission = (table, percent) => (sku) => Math.floor((table.get(sku).amount * percent) / 100);
