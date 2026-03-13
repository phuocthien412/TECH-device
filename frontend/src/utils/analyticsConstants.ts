export const COLOR_PALETTE = ['#5B8FF9', '#61DDAA', '#65789B', '#F6BD16', '#7262fd', '#78D3F8', '#F6903D', '#F08BB4'];

export const KEY_ALIASES = {
    customer: ['End User', 'customer', 'customer_name', 'enduser', 'end_user', 'khach_hang', 'khachhang', 'ten_khach_hang'],
    brand: ['Brand', 'brand', 'hang', 'vendor'],
    category: ['Category', 'category', 'danh_muc', 'type', 'product_type'],
    model: ['Product Model', 'product_model', 'product', 'model', 'device', 'device_name']
};

export const detectBrandFromModel = (value?: string): string | undefined => {
    if (!value) return undefined;
    const lower = value.toLowerCase();
    if (lower.startsWith('aruba') || lower.startsWith('hpe') || lower.startsWith('hewlett')) return 'HPE Aruba';
    if (lower.startsWith('cisco') || lower.startsWith('csico')) return 'Cisco';
    if (lower.startsWith('dell')) return 'Dell';
    if (lower.startsWith('juniper')) return 'Juniper';
    if (lower.startsWith('fortinet') || lower.startsWith('fortigate')) return 'Fortinet';
    if (lower.startsWith('palo alto') || lower.startsWith('pa-') || lower.startsWith('Palo Alto') || lower.startsWith('Palo Alto Networks')) return 'Palo Alto Networks';
    if (lower.startsWith('mikrotik')) return 'MikroTik';
    if (lower.startsWith('unifi') || lower.startsWith('ubiquiti')) return 'Ubiquiti';
    if (lower.startsWith('huawei')) return 'Huawei';
    if (lower.startsWith('tp-link') || lower.startsWith('tplink')) return 'TP-Link';
    if (lower.startsWith('ruckus')) return 'Ruckus';
    if (lower.startsWith('ruijie')) return 'Ruijie';
    if (lower.startsWith('sonicwall')) return 'SonicWall';
    const firstWord = value.split(' ')[0];
    return firstWord || undefined;
};

export const detectCategoryFromModel = (value?: string): string | undefined => {
    if (!value) return undefined;
    const lower = value.toLowerCase();
    if (lower.includes('mobility conductor')) return 'Mobility Conductor';
    if (lower.includes('controller')) return 'Controller';
    if (lower.includes('access point') || lower.includes('ap-') || lower.includes('wifi') || lower.includes('wi-fi') || lower.includes('ap')) return 'AP';
    if (lower.includes('switch')) return 'Switch';
    if (lower.includes('wireless')) return 'Wireless';
    if (lower.includes('router')) return 'Router';
    if (lower.includes('firewall') || lower.includes('fortigate') || lower.includes('pa-')) return 'Firewall';
    if (lower.includes('gateway')) return 'Gateway';
    if (lower.includes('ethenetsensor') || lower.includes('ethernet sensor') || lower.includes('ethernetsensor') || lower.includes('sensor')) {
        return 'EthernetSensor';
    }
    if (lower.includes('server')) return 'Server';
    if (lower.includes('storage') || lower.includes('nas') || lower.includes('san')) return 'Storage';
    if (lower.includes('ups')) return 'UPS';
    return undefined;
};