export const COLOR_PALETTE = ['#5B8FF9', '#61DDAA', '#65789B', '#F6BD16', '#7262fd', '#78D3F8', '#F6903D', '#F08BB4'];

export const KEY_ALIASES = {
    customer: ['End User', 'customer', 'customer_name', 'enduser', 'end_user', 'khach_hang', 'khachhang', 'ten_khach_hang'],
    brand: ['Brand', 'brand', 'hang', 'vendor'],
    category: ['Category', 'category', 'danh_muc', 'type', 'product_type'],
    model: ['Product Model', 'product_model', 'product', 'model', 'device', 'device_name']
};

const VN_PREFIXES = [
    'thiết bị thu phát vô tuyến',
    'thiết bị chuyển mạch',
    'thiết bị chuyển đổi quang',
    'thiết bị',
    'nguồn vi tính',
    'nguồn',
    'quạt',
    'bộ',
    'máy'
];

const BRAND_RULES = [
    { name: 'HPE Aruba', keywords: ['aruba', 'hpe', 'hewlett'] },
    { name: 'Cisco', keywords: ['cisco', 'csico'] },
    { name: 'Dell', keywords: ['dell'] },
    { name: 'Juniper', keywords: ['juniper'] },
    { name: 'Fortinet', keywords: ['fortinet', 'fortigate'] },
    { name: 'Palo Alto Networks', keywords: ['palo alto', 'pa-'] },
    { name: 'MikroTik', keywords: ['mikrotik'] },
    { name: 'Ubiquiti', keywords: ['unifi', 'ubiquiti'] },
    { name: 'Huawei', keywords: ['huawei'] },
    { name: 'TP-Link', keywords: ['tp-link', 'tplink'] },
    { name: 'Ruckus', keywords: ['ruckus'] },
    { name: 'Ruijie', keywords: ['ruijie'] },
    { name: 'SonicWall', keywords: ['sonicwall'] }
];

const CATEGORY_RULES = [
    { name: 'AP(outdoor)', keywords: ['outdoor'] },
    { name: 'Mobility Conductor', keywords: ['mobility conductor'] },
    { name: 'Controller', keywords: ['controller'] },
    { name: 'AP', keywords: ['access point', 'ap-', 'wifi', 'wi-fi', 'ap'] },
    { name: 'Switch', keywords: ['switch', 'chuyển mạch'] },
    { name: 'Wireless', keywords: ['wireless'] },
    { name: 'Router', keywords: ['router'] },
    { name: 'Firewall', keywords: ['firewall', 'fortigate', 'pa-'] },
    { name: 'Gateway', keywords: ['gateway'] },
    { name: 'EthernetSensor', keywords: ['ethenetsensor', 'ethernet sensor', 'sensor'] },
    { name: 'Server', keywords: ['server'] },
    { name: 'Storage', keywords: ['storage', 'nas', 'san'] },
    { name: 'UPS', keywords: ['ups'] },
    { name: 'Power Supply', keywords: ['nguồn', 'power supply'] },
    { name: 'Fan', keywords: ['quạt', 'fan'] },
    { name: 'Transceiver', keywords: ['transceiver', 'sfp', 'module quang', 'chuyển đổi quang'] }
];

const SLA_RULES = [
    { name: 'Next Businessday', keywords: ['nbd', 'next business day', 'next businessday'] },
    { name: 'Same Businessday', keywords: ['sbd', 'same business day', 'same businessday'] },
    { name: '24x7', keywords: ['24x7', '24/7', '4 hour response', '4hr'] },
    { name: '9x5', keywords: ['9x5', 'business hours', 'business-hours'] }
];

export const detectBrandFromModel = (value?: string): string | undefined => {
    if (!value) return undefined;
    const lower = value.toLowerCase();

    // 1. Try keyword-based brand rules (searching anywhere in string)
    for (const rule of BRAND_RULES) {
        if (rule.keywords.some(k => lower.includes(k))) {
            return rule.name;
        }
    }

    // 2. Fallback: Strip common prefixes and take the first word
    let nameToSplit = value;
    for (const p of VN_PREFIXES) {
        if (lower.startsWith(p)) {
            nameToSplit = value.substring(p.length).trim();
            break;
        }
    }

    const firstWord = nameToSplit.split(' ')[0];
    return firstWord || undefined;
};

export const detectCategoryFromModel = (value?: string): string | undefined => {
    if (!value) return undefined;
    const lower = value.toLowerCase();

    for (const rule of CATEGORY_RULES) {
        if (rule.keywords.some(k => lower.includes(k))) {
            return rule.name;
        }
    }

    return undefined;
};

export const detectSla = (value?: string): string | undefined => {
    if (!value) return undefined;
    const lower = value.toLowerCase();

    for (const rule of SLA_RULES) {
        if (rule.keywords.some(k => lower.includes(k))) {
            return rule.name;
        }
    }

    return undefined;
};