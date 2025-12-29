export const areCategoriesCompatible = (cat1?: string, cat2?: string): boolean => {
    if (!cat1 || !cat2) return true; // Allow if category is missing (uncategorized)

    const c1 = cat1.toLowerCase();
    const c2 = cat2.toLowerCase();

    // Exact match
    if (c1 === c2) return true;

    // Switch grouping (e.g., "Switch", "Switch Layer 2", "Core Switch")
    if (c1.includes('switch') && c2.includes('switch')) return true;

    // AP grouping (e.g., "AP", "Access Point", "Indoor AP")
    if (
        (c1.includes('ap') || c1.includes('access point')) &&
        (c2.includes('ap') || c2.includes('access point'))
    ) return true;

    // Router/Gateway grouping
    if (
        (c1.includes('router') || c1.includes('gateway')) &&
        (c2.includes('router') || c2.includes('gateway'))
    ) return true;

    return false;
};
