export const createCommission = (table, percent) => (sku) => Math.floor((table.get(sku) * percent) / 100);
